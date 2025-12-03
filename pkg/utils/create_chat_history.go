package utils

import (
	"context"
	"elm/pkg/models"
	"elm/pkg/storage"
	"fmt"
	"path/filepath"

	"google.golang.org/genai"
)

func CreateChatHistory(ctx context.Context, storageClient storage.Storage, threadId string, head string, thread *models.Thread) ([]*genai.Content, error) {
	messagesLookup := make(map[string]*models.Message)
	for _, message := range thread.Messages {
		messagesLookup[message.ID] = message
	}

	history := []*genai.Content{}

	currentMessage := messagesLookup[head]
	if currentMessage == nil {
		return nil, fmt.Errorf("unable to find starting message")
	}

	for {
		parts := []*genai.Part{
			genai.NewPartFromText(currentMessage.Content),
		}

		for _, file := range currentMessage.InputDocLinks {
			contents, err := storageClient.GetFile(ctx, threadId, file)
			if err != nil {
				return nil, err
			}

			mimeType := "text/plain"
			switch filepath.Ext(file) {
			case ".pdf":
				mimeType = "application/pdf"
			case ".png":
				mimeType = "image/png"
			case ".jpg":
				mimeType = "image/jpeg"
			}

			parts = append(parts, genai.NewPartFromBytes(contents, mimeType))
		}

		for _, artifact := range currentMessage.Artifacts {
			contents, err := storageClient.GetFile(ctx, threadId, artifact)
			if err != nil {
				return nil, err
			}

			parts = append(parts, genai.NewPartFromBytes(contents, "text/plain"))
		}

		history = append([]*genai.Content{
			{
				Role:  currentMessage.Role,
				Parts: parts,
			},
		}, history...)

		if currentMessage.PreviousMessageId == nil {
			break
		}

		currentMessage = messagesLookup[*currentMessage.PreviousMessageId]
	}

	return history, nil
}
