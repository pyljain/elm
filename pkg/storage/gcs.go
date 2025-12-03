package storage

import (
	"bytes"
	"context"
	"encoding/base64"
	"fmt"
	"io"
	"log"

	"cloud.google.com/go/storage"
)

type GCS struct {
	client *storage.Client
	bucket string
}

var _ Storage = (*GCS)(nil)

func NewGCS(ctx context.Context, bucketName string) (*GCS, error) {
	// Upload files to GCS
	client, err := storage.NewClient(ctx)
	if err != nil {
		log.Printf("Unable to instantiate a storage client %s", err)
	}

	return &GCS{
		client: client,
		bucket: bucketName,
	}, nil
}

func (g *GCS) UploadFiles(ctx context.Context, threadId string, files []File) error {
	for _, f := range files {
		b, err := base64.StdEncoding.DecodeString(f.Contents)
		if err != nil {
			return err
		}

		buf := bytes.NewBuffer(b)
		wc := g.client.Bucket(g.bucket).Object(fmt.Sprintf("%s/%s", threadId, f.FileName)).NewWriter(ctx)
		if _, err = io.Copy(wc, buf); err != nil {
			return fmt.Errorf("io.Copy: %w", err)
		}
		// Data can continue to be added to the file until the writer is closed.
		if err := wc.Close(); err != nil {
			return fmt.Errorf("Writer.Close: %w", err)
		}
	}

	return nil
}

func (g *GCS) GetFile(ctx context.Context, threadId string, fileName string) (contents []byte, err error) {
	// Download the file from GCS
	reader, err := g.client.Bucket(g.bucket).Object(fmt.Sprintf("%s/%s", threadId, fileName)).NewReader(ctx)
	if err != nil {
		return nil, err
	}
	defer reader.Close()

	b, err := io.ReadAll(reader)
	if err != nil {
		return nil, err
	}

	return b, nil
}
