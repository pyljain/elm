package db

import (
	"elm/pkg/models"
	"elm/pkg/utils"
	"encoding/json"
	"fmt"

	badger "github.com/dgraph-io/badger/v4"
)

type Badger struct {
	conn *badger.DB
}

var _ DB = (*Badger)(nil)

func NewBadger(filename string) (*Badger, error) {
	db, err := badger.Open(badger.DefaultOptions(filename))
	if err != nil {
		return nil, err
	}

	return &Badger{
		conn: db,
	}, nil
}

func (b *Badger) Close() error {
	return b.conn.Close()
}

func (b *Badger) GetThread(threadId string) (*models.Thread, error) {
	// Using the thread ID, get all thread record
	var thread models.Thread
	err := b.conn.View(func(txn *badger.Txn) error {
		threadItem, err := txn.Get([]byte(fmt.Sprintf("thread:%s", threadId)))
		if err != nil {
			return err
		}

		threadItem.Value(func(val []byte) error {
			var messages []*models.Message
			err = json.Unmarshal(val, &thread)
			if err != nil {
				return err
			}

			// Get all messages with prefix
			it := txn.NewIterator(badger.DefaultIteratorOptions)
			defer it.Close()
			prefix := []byte(fmt.Sprintf("message:%s", threadId))

			for it.Seek(prefix); it.ValidForPrefix(prefix); it.Next() {
				item := it.Item()
				k := item.Key()
				err := item.Value(func(v []byte) error {
					fmt.Printf("key=%s, value=%s\n", k, v)
					m := models.Message{}
					err := json.Unmarshal(v, &m)
					if err != nil {
						return err
					}
					messages = append(messages, &m)
					return nil
				})
				if err != nil {
					return err
				}
			}

			thread.Messages = messages

			return nil
		})

		return nil
	})
	if err != nil {
		return nil, err
	}

	return &thread, nil
}

func (b *Badger) CreateThread(thread *models.Thread) (string, error) {
	threadId := utils.GenerateUUID()
	err := b.conn.Update(func(txn *badger.Txn) error {

		thread.ID = threadId

		threadBytes, err := json.Marshal(thread)
		if err != nil {
			return err
		}

		err = txn.Set([]byte(fmt.Sprintf("thread:%s", threadId)), threadBytes)
		if err != nil {
			return err
		}
		return nil
	})
	return threadId, err
}

func (b *Badger) ListThreads() ([]*models.Thread, error) {
	var threads []*models.Thread
	err := b.conn.View(func(txn *badger.Txn) error {
		it := txn.NewIterator(badger.DefaultIteratorOptions)
		defer it.Close()
		prefix := []byte("thread:")

		for it.Seek(prefix); it.ValidForPrefix(prefix); it.Next() {
			item := it.Item()

			err := item.Value(func(v []byte) error {

				t := models.Thread{}
				err := json.Unmarshal(v, &t)
				if err != nil {
					return err
				}
				threads = append(threads, &t)
				return nil
			})
			if err != nil {
				return err
			}
		}

		return nil
	})
	if err != nil {
		return nil, err
	}

	return threads, nil
}

func (b *Badger) CreateMessage(threadId string, message *models.Message) (string, error) {

	messageId := utils.GenerateUUID()

	err := b.conn.Update(func(txn *badger.Txn) error {
		message.ID = messageId
		message.ThreadId = threadId

		messageBytes, err := json.Marshal(message)
		if err != nil {
			return err
		}

		compositeKey := fmt.Sprintf("message:%s:%s", threadId, messageId)

		// Create message in database
		err = txn.Set([]byte(compositeKey), messageBytes)
		if err != nil {
			return err
		}

		// Update children in parent message
		if message.PreviousMessageId != nil {
			parentCompositeKey := fmt.Sprintf("message:%s:%s", threadId, *message.PreviousMessageId)
			parentMessageBytes, err := txn.Get([]byte(parentCompositeKey))
			if err != nil {
				return err
			}

			parentMessageBytes.Value(func(val []byte) error {
				var parentMessage models.Message
				err = json.Unmarshal(val, &parentMessage)
				if err != nil {
					return err
				}

				parentMessage.Children = append(parentMessage.Children, messageId)
				parentMessageBytes, err := json.Marshal(parentMessage)
				if err != nil {
					return err
				}
				return txn.Set([]byte(parentCompositeKey), parentMessageBytes)
			})
		}

		// Update thread with latest message ID / head
		thread, err := txn.Get([]byte(fmt.Sprintf("thread:%s", threadId)))
		if err != nil {
			return err
		}

		thread.Value(func(val []byte) error {
			var thread models.Thread
			err = json.Unmarshal(val, &thread)
			if err != nil {
				return err
			}

			thread.Head = messageId
			threadBytes, err := json.Marshal(thread)
			if err != nil {
				return err
			}
			return txn.Set([]byte(fmt.Sprintf("thread:%s", threadId)), threadBytes)
		})

		return nil
	})
	return messageId, err
}
