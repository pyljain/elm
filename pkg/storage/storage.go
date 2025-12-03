package storage

import "context"

type Storage interface {
	UploadFiles(ctx context.Context, threadId string, files []File) error
	GetFile(ctx context.Context, threadId string, fileName string) (contents []byte, err error)
}

type File struct {
	FileName string `json:"fileName"`
	Contents string `json:"contents"`
}
