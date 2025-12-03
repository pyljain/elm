package routes

import (
	"log"
	"net/http"
)

func (s *Server) GetFile(w http.ResponseWriter, r *http.Request) {
	threadId := r.PathValue("threadId")
	docName := r.PathValue("doc")
	log.Printf("Getting thread %s", threadId)
	if threadId == "" {
		http.Error(w, "You must pass a thread ID", http.StatusMethodNotAllowed)
		return
	}

	fileContents, err := s.store.GetFile(r.Context(), threadId, docName)
	if err != nil {
		http.Error(w, "Error getting file", http.StatusInternalServerError)
		return
	}

	w.Write(fileContents)

}
