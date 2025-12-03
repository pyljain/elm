package routes

import (
	"encoding/json"
	"net/http"
)

func (s *Server) ListThreads(w http.ResponseWriter, r *http.Request) {

	threads, err := s.db.ListThreads()
	if err != nil {
		http.Error(w, "Unable to retrieve threads", http.StatusInternalServerError)
		return
	}

	err = json.NewEncoder(w).Encode(&threads)
	if err != nil {
		http.Error(w, "Unable to retrieve threads", http.StatusInternalServerError)
		return
	}
}
