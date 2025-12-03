package models

type Message struct {
	ID                string   `json:"id"`
	ThreadId          string   `json:"threadId"`
	Content           string   `json:"content"`
	Role              string   `json:"role"`
	InputDocLinks     []string `json:"inputDocuments"`
	Artifacts         []string `json:"artifacts"`
	PreviousMessageId *string  `json:"parentId"`
	Children          []string `json:"children"`
}
