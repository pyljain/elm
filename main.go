package main

import (
	"context"
	"elm/pkg/db"
	"elm/pkg/routes"
	"elm/pkg/storage"
	"log"
	"net/http"
	"os"
)

func main() {
	// Create a server to server UI and APIs
	ctx := context.Background()
	d, err := db.NewBadger("./elm.badger")
	if err != nil {
		log.Printf("Unable to instantiate database %s", err)
		os.Exit(-1)
	}

	store, err := storage.NewGCS(ctx, "elm-bucket")
	if err != nil {
		log.Printf("Unable to create a store %s", err)
		return
	}
	svr, err := routes.NewServer(d, store)
	if err != nil {
		log.Printf("Unable to instantiate server %s", err)
		os.Exit(-1)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/v1/threads/{threadId}/messages/{messageId}/documents/{doc}", svr.GetFile)
	mux.HandleFunc("POST /api/v1/threads/{threadId}/messages", svr.CreateMessage)
	mux.HandleFunc("GET /api/v1/threads/{threadId}", svr.GetThread)
	mux.HandleFunc("POST /api/v1/threads", svr.CreateThread)
	mux.HandleFunc("GET /api/v1/threads", svr.ListThreads)

	err = http.ListenAndServe(":9014", mux)
	if err != nil {
		log.Printf("Unable to start the server: %v", err)
	}

	// APIs are
	// POST /api/v1/threads -> Create a thread
	// GET /api/v1/threads/1 -> Get a thread
	// POST /api/v1/threads/1/message -> Create a message
}
