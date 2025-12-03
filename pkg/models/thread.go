package models

type Thread struct {
	ID       string     `json:"id"`
	Title    string     `json:"title"`
	Head     string     `json:"head"`
	Messages []*Message `json:"messages"`
}
