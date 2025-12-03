package routes

import (
	"elm/pkg/db"
	"elm/pkg/models"
	"elm/pkg/storage"
	"encoding/json"
	"log"
	"net/http"
)

type Server struct {
	db    db.DB
	store storage.Storage
}

func NewServer(database db.DB, store storage.Storage) (*Server, error) {
	return &Server{
		db:    database,
		store: store,
	}, nil
}

func (s *Server) CreateThread(w http.ResponseWriter, r *http.Request) {

	t := models.Thread{}
	err := json.NewDecoder(r.Body).Decode(&t)
	if err != nil {
		log.Printf("Unable to marshal request body %s", err)
		http.Error(w, "Unable to create a thread", http.StatusInternalServerError)
		return
	}
	threadId, err := s.db.CreateThread(&t)
	if err != nil {
		log.Printf("Error creating thread %s", err)
		http.Error(w, "Unable to create a thread", http.StatusInternalServerError)
		return
	}

	w.Write([]byte(threadId))

}
