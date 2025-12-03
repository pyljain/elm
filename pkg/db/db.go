package db

import "elm/pkg/models"

type DB interface {
	CreateThread(thread *models.Thread) (string, error)
	GetThread(threadId string) (*models.Thread, error)
	ListThreads() ([]*models.Thread, error)
	CreateMessage(threadId string, message *models.Message) (string, error)
	Close() error
}
