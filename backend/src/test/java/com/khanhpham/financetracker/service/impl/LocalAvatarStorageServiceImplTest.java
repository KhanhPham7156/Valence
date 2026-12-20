package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.exception.AvatarNotFoundException;
import com.khanhpham.financetracker.exception.FileTooLargeException;
import com.khanhpham.financetracker.exception.InvalidAvatarFileException;
import com.khanhpham.financetracker.service.AvatarStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LocalAvatarStorageServiceImplTest {

    @TempDir
    Path tempDir;

    private LocalAvatarStorageServiceImpl storageService;

    @BeforeEach
    void setUp() {
        storageService = new LocalAvatarStorageServiceImpl(tempDir.toString(), 2L * 1024 * 1024);
    }

    private byte[] validPngBytes() {
        return new byte[]{
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
        };
    }

    private byte[] validJpegBytes() {
        return new byte[]{
                (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0,
                0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01
        };
    }

    private byte[] validWebpBytes() {
        return new byte[]{
                0x52, 0x49, 0x46, 0x46, // RIFF
                0x24, 0x00, 0x00, 0x00,
                0x57, 0x45, 0x42, 0x50, // WEBP
                0x56, 0x50, 0x38, 0x20
        };
    }

    @Test
    void storeAvatar_whenValidPng_storesWithUuidAndLoadsBack() throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", "photo.png", "image/png", validPngBytes());

        String url = storageService.storeAvatar(file);

        assertThat(url).startsWith(AvatarStorageService.AVATAR_URL_PREFIX).endsWith(".png");
        String filename = url.substring(AvatarStorageService.AVATAR_URL_PREFIX.length());
        assertThat(Files.exists(tempDir.resolve(filename))).isTrue();

        AvatarStorageService.StoredAvatar loaded = storageService.loadAvatar(filename);
        assertThat(loaded.mediaType()).isEqualTo(MediaType.IMAGE_PNG);
        assertThat(loaded.resource().exists()).isTrue();
    }

    @Test
    void storeAvatar_whenValidJpeg_storesAsJpg() {
        MockMultipartFile file = new MockMultipartFile("file", "photo.jpeg", "image/jpeg", validJpegBytes());

        String url = storageService.storeAvatar(file);

        assertThat(url).startsWith(AvatarStorageService.AVATAR_URL_PREFIX).endsWith(".jpg");
        String filename = url.substring(AvatarStorageService.AVATAR_URL_PREFIX.length());
        AvatarStorageService.StoredAvatar loaded = storageService.loadAvatar(filename);
        assertThat(loaded.mediaType()).isEqualTo(MediaType.IMAGE_JPEG);
    }

    @Test
    void storeAvatar_whenValidWebp_storesAsWebp() {
        MockMultipartFile file = new MockMultipartFile("file", "photo.webp", "image/webp", validWebpBytes());

        String url = storageService.storeAvatar(file);

        assertThat(url).startsWith(AvatarStorageService.AVATAR_URL_PREFIX).endsWith(".webp");
        String filename = url.substring(AvatarStorageService.AVATAR_URL_PREFIX.length());
        AvatarStorageService.StoredAvatar loaded = storageService.loadAvatar(filename);
        assertThat(loaded.mediaType()).isEqualTo(MediaType.parseMediaType("image/webp"));
    }

    @Test
    void storeAvatar_whenEmpty_throwsInvalidAvatarFileException() {
        MockMultipartFile file = new MockMultipartFile("file", "empty.png", "image/png", new byte[0]);

        assertThatThrownBy(() -> storageService.storeAvatar(file))
                .isInstanceOf(InvalidAvatarFileException.class)
                .hasMessageContaining("empty");
    }

    @Test
    void storeAvatar_whenExceedsMaxSize_throwsFileTooLargeException() {
        byte[] oversized = new byte[2 * 1024 * 1024 + 1];
        System.arraycopy(validPngBytes(), 0, oversized, 0, validPngBytes().length);
        MockMultipartFile file = new MockMultipartFile("file", "big.png", "image/png", oversized);

        assertThatThrownBy(() -> storageService.storeAvatar(file))
                .isInstanceOf(FileTooLargeException.class)
                .hasMessageContaining("2 MB");
    }

    @Test
    void storeAvatar_whenSpoofedMimeWithHtmlPayload_throwsInvalidAvatarFileException() {
        byte[] fakePng = "<svg onload=alert(1)></svg>".getBytes();
        MockMultipartFile file = new MockMultipartFile("file", "evil.png", "image/png", fakePng);

        assertThatThrownBy(() -> storageService.storeAvatar(file))
                .isInstanceOf(InvalidAvatarFileException.class)
                .hasMessageContaining("JPEG, PNG, or WebP");
    }

    @Test
    void loadAvatar_whenPathTraversalAttempt_throwsAvatarNotFoundException() {
        assertThatThrownBy(() -> storageService.loadAvatar("../secret.png"))
                .isInstanceOf(AvatarNotFoundException.class);
    }

    @Test
    void loadAvatar_whenMissingFile_throwsAvatarNotFoundException() {
        assertThatThrownBy(() -> storageService.loadAvatar("11111111-1111-1111-1111-111111111111.png"))
                .isInstanceOf(AvatarNotFoundException.class);
    }

    @Test
    void deleteAvatarByUrl_whenLocalAvatarExists_deletesFile() {
        MockMultipartFile file = new MockMultipartFile("file", "photo.png", "image/png", validPngBytes());
        String url = storageService.storeAvatar(file);
        String filename = url.substring(AvatarStorageService.AVATAR_URL_PREFIX.length());
        assertThat(Files.exists(tempDir.resolve(filename))).isTrue();

        storageService.deleteAvatarByUrl(url);

        assertThat(Files.exists(tempDir.resolve(filename))).isFalse();
    }

    @Test
    void deleteAvatarByUrl_whenExternalUrlOrNull_ignoresSafely() {
        storageService.deleteAvatarByUrl(null);
        storageService.deleteAvatarByUrl("https://example.com/avatar.png");
        storageService.deleteAvatarByUrl("/api/v1/users/avatars/../../etc/passwd");
    }
}
