package routes

import (
	"context"
	"elm/pkg/models"
	"elm/pkg/storage"
	"elm/pkg/utils"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log"
	"net/http"

	_ "embed"

	"google.golang.org/genai"
)

//go:embed systemPrompt.md
var systemPrompt string

func (s *Server) CreateMessage(w http.ResponseWriter, r *http.Request) {

	// Get Thread ID
	threadId := r.PathValue("threadId")
	log.Printf("Thread ID: %s", threadId)

	// Parse JSON
	var req CreateMessageRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		http.Error(w, "Unable to unmarshal request", http.StatusInternalServerError)
		return
	}

	// Upload files
	err = s.store.UploadFiles(r.Context(), threadId, req.InputFiles)
	if err != nil {
		http.Error(w, "Unable to upload files to GCS", http.StatusInternalServerError)
		return
	}

	// Insert human message in database
	var previousMessageId *string = nil
	if req.ParentId != "" {
		previousMessageId = &req.ParentId
	}

	inputDocs := []string{}
	for _, f := range req.InputFiles {
		inputDocs = append(inputDocs, f.FileName)
	}

	newUserMessageId, err := s.db.CreateMessage(threadId, &models.Message{
		ThreadId:          threadId,
		Content:           req.Text,
		InputDocLinks:     inputDocs,
		Artifacts:         []string{},
		Role:              genai.RoleUser,
		PreviousMessageId: previousMessageId,
		Children:          []string{},
	})
	if err != nil {
		log.Printf("Unable to create message %s", err)
		http.Error(w, "Unable to create message", http.StatusInternalServerError)
		return
	}

	// Contruct History based on ParentID
	t, err := s.db.GetThread(threadId)
	if err != nil {
		http.Error(w, "Unable to retrieve thread", http.StatusInternalServerError)
		return
	}

	chatHistory, err := utils.CreateChatHistory(r.Context(), s.store, threadId, newUserMessageId, t)
	if err != nil {
		http.Error(w, "Unable to create chat history", http.StatusInternalServerError)
		return
	}

	// Call LLM
	inferenceFn, err := createVertexClient(r.Context(), systemPrompt)
	if err != nil {
		http.Error(w, "Unable to create inference client", http.StatusInternalServerError)
		return
	}

	resp, err := inferenceFn(chatHistory)
	if err != nil {
		log.Printf("Unable to generate response %s", err)
		http.Error(w, "Unable to generate response", http.StatusInternalServerError)
		return
	}

	log.Printf("Response from the model is %+v", resp.Parts)

	// Extract message and artifacts
	for _, p := range resp.Parts {
		if p.Text != "" {
			reply, artifacts, err := utils.ExtractReplyAndArtifacts(p.Text)
			if err != nil {
				log.Printf("Unable to extract reply and artifacts %s", err)
				http.Error(w, "Unable to extract reply and artifacts", http.StatusInternalServerError)
				return
			}

			log.Printf("Reply: %s", reply)
			log.Printf("Artifacts: %v", artifacts)

			// Insert Artifacts into object store
			files := []storage.File{}
			fileNames := []string{}
			for atName, atContents := range artifacts {
				contentsBase64 := base64.StdEncoding.EncodeToString([]byte(atContents))
				files = append(files, storage.File{
					FileName: atName,
					Contents: contentsBase64,
				})

				fileNames = append(fileNames, atName)
			}

			err = s.store.UploadFiles(r.Context(), threadId, files)
			if err != nil {
				log.Printf("Unable to upload artifacts to GCS %s", err)
				http.Error(w, "Unable to upload artifacts to GCS", http.StatusInternalServerError)
				return
			}

			// Insert message into database
			msg := models.Message{
				ThreadId:          threadId,
				Content:           reply,
				Role:              genai.RoleModel,
				Artifacts:         fileNames,
				PreviousMessageId: &newUserMessageId,
			}

			_, err = s.db.CreateMessage(threadId, &msg)
			if err != nil {
				log.Printf("Unable to insert response into the datastore %s", err)
				http.Error(w, "Unable to insert response into the datastore", http.StatusInternalServerError)
				return
			}

		}
	}

	// Send response to frontend
	w.WriteHeader(http.StatusCreated)
	thread, err := s.db.GetThread(threadId)
	if err != nil {
		log.Printf("Unable to fetch from datastore %s", err)
		http.Error(w, "Unable to fetch from datastore", http.StatusInternalServerError)
		return
	}

	err = json.NewEncoder(w).Encode(thread)
	if err != nil {
		log.Printf("Unable to encode json %s", err)
		http.Error(w, "Unable to encode json", http.StatusInternalServerError)
		return
	}
}

type InferenceClient func(history []*genai.Content) (*genai.Content, error)

const modelName = "gemini-3-pro-preview"

func createVertexClient(ctx context.Context, systemPrompt string) (InferenceClient, error) {
	client, err := genai.NewClient(ctx, nil)
	if err != nil {
		return nil, err
	}

	if client.ClientConfig().Backend == genai.BackendVertexAI {
		fmt.Println("Calling VertexAI Backend...")
	} else {
		fmt.Println("Calling GeminiAPI Backend...")
	}

	var config *genai.GenerateContentConfig = &genai.GenerateContentConfig{
		Temperature: genai.Ptr[float32](0.5),
		SystemInstruction: &genai.Content{
			Parts: []*genai.Part{genai.NewPartFromText(systemPrompt)},
		},
		// Tools: nil,
	}

	return func(history []*genai.Content) (*genai.Content, error) {
		result, err := client.Models.GenerateContent(ctx, modelName, history, config)
		if err != nil {
			return nil, err
		}

		return result.Candidates[0].Content, nil
	}, nil
}

type CreateMessageRequest struct {
	Text       string         `json:"text"`
	ParentId   string         `json:"parentId"`
	InputFiles []storage.File `json:"inputFiles"`
}
