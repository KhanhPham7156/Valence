package com.khanhpham.financetracker.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "user_hidden_categories",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_user_hidden_categories_user_category", columnNames = {"user_id", "category_id"})
        },
        indexes = {
                @Index(name = "idx_user_hidden_categories_user", columnList = "user_id")
        }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserHiddenCategories {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private Users user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Categories category;

    @CreationTimestamp
    @Column(name = "hidden_at", nullable = false, updatable = false)
    private LocalDateTime hiddenAt;
}
