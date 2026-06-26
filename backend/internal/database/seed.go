package database

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

func SeedAdmin(ctx context.Context, pool *pgxpool.Pool) error {
	var count int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM users WHERE role = 'admin'`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}

	hash, err := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	_, err = pool.Exec(ctx, `
		INSERT INTO users (name, email, password_hash, role)
		VALUES ('System Admin', 'admin@aismarttransport.et', $1, 'admin')
		ON CONFLICT (email) DO NOTHING
	`, string(hash))
	if err != nil {
		return fmt.Errorf("seed admin: %w", err)
	}
	fmt.Println("seeded default admin: admin@aismarttransport.et / admin123")
	return nil
}
