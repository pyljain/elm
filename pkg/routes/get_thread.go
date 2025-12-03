package routes

import (
	"encoding/json"
	"log"
	"net/http"
)

func (s *Server) GetThread(w http.ResponseWriter, r *http.Request) {
	threadId := r.PathValue("threadId")
	log.Printf("Getting thread %s", threadId)
	if threadId == "" {
		http.Error(w, "You must pass a thread ID", http.StatusMethodNotAllowed)
		return
	}

	thread, err := s.db.GetThread(threadId)
	if err != nil {
		http.Error(w, "Unable to retrieve thread", http.StatusInternalServerError)
		return
	}

	err = json.NewEncoder(w).Encode(&thread)
	if err != nil {
		http.Error(w, "Unable to retrieve thread", http.StatusInternalServerError)
		return
	}
}
