package utils

import (
	"regexp"
	"strings"
)

func ExtractReplyAndArtifacts(text string) (reply string, artifacts map[string]string, err error) {
	artifacts = make(map[string]string)

	// Extract reply content
	replyRegex := regexp.MustCompile(`<reply>\s*([\s\S]*?)\s*</reply>`)
	replyMatches := replyRegex.FindStringSubmatch(text)
	if len(replyMatches) > 1 {
		reply = strings.TrimSpace(replyMatches[1])
	}

	// Extract artifacts with their names and content
	artifactRegex := regexp.MustCompile(`<artifact\s+name="([^"]+)">\s*([\s\S]*?)\s*</artifact>`)
	artifactMatches := artifactRegex.FindAllStringSubmatch(text, -1)

	for _, match := range artifactMatches {
		if len(match) > 2 {
			name := match[1]
			content := strings.TrimSpace(match[2])
			artifacts[name] = content
		}
	}

	return reply, artifacts, nil
}
