package utils

import "github.com/google/uuid"

func GenerateUUID() string {
	uuid, err := uuid.NewV7()
	if err != nil {
		return ""
	}
	return uuid.String()
}
