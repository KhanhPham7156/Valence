package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.dto.request.ChangePasswordRequest;
import com.khanhpham.financetracker.dto.request.UserUpdateRequest;
import com.khanhpham.financetracker.dto.response.UserResponse;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.model.enums.UserRole;
import com.khanhpham.financetracker.repository.UsersRepository;
import com.khanhpham.financetracker.service.AvatarStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceImplTest {

    @Mock
    private UsersRepository usersRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private AvatarStorageService avatarStorageService;

    @InjectMocks
    private UserServiceImpl userService;

    private Users user;

    @BeforeEach
    void setUp() {
        user = Users.builder()
                .id(1L)
                .username("alice")
                .email("alice@example.com")
                .password("encoded-old-pass")
                .fullName("Alice Nguyen")
                .phoneNumber("0901234567")
                .avatarUrl("https://example.com/old.png")
                .defaultCurrency("VND")
                .language("vi")
                .timezone("Asia/Ho_Chi_Minh")
                .role(UserRole.USER)
                .emailVerified(true)
                .isActive(true)
                .build();
    }

    // ==================== getCurrentUser ====================

    @Test
    void getCurrentUser_whenExists_returnsUserResponse() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));

        UserResponse response = userService.getCurrentUser("alice");

        assertThat(response.getId()).isEqualTo(1L);
        assertThat(response.getUsername()).isEqualTo("alice");
        assertThat(response.getEmail()).isEqualTo("alice@example.com");
        assertThat(response.getFullName()).isEqualTo("Alice Nguyen");
        assertThat(response.getDefaultCurrency()).isEqualTo("VND");
        assertThat(response.getRole()).isEqualTo("USER");
    }

    @Test
    void getCurrentUser_whenNotFound_throwsUsernameNotFoundException() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> userService.getCurrentUser("missing"))
                .isInstanceOf(UsernameNotFoundException.class)
                .hasMessageContaining("missing");
    }

    // ==================== updateCurrentUser ====================

    @Test
    void updateCurrentUser_whenAllFieldsProvided_updatesAllFieldsAndSaves() {
        UserUpdateRequest request = UserUpdateRequest.builder()
                .fullName("Alice Tran")
                .phoneNumber("0987654321")
                .avatarUrl("https://example.com/new.png")
                .defaultCurrency("USD")
                .language("en")
                .timezone("UTC")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(usersRepository.save(any(Users.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse response = userService.updateCurrentUser("alice", request);

        assertThat(response.getFullName()).isEqualTo("Alice Tran");
        assertThat(response.getPhoneNumber()).isEqualTo("0987654321");
        assertThat(response.getAvatarUrl()).isEqualTo("https://example.com/new.png");
        assertThat(response.getDefaultCurrency()).isEqualTo("USD");
        assertThat(response.getLanguage()).isEqualTo("en");
        assertThat(response.getTimezone()).isEqualTo("UTC");
        verify(usersRepository).save(user);
    }

    @Test
    void updateCurrentUser_whenPartialFieldsProvided_preservesUnspecifiedFields() {
        UserUpdateRequest request = UserUpdateRequest.builder()
                .fullName("Alice Updated")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(usersRepository.save(any(Users.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse response = userService.updateCurrentUser("alice", request);

        assertThat(response.getFullName()).isEqualTo("Alice Updated");
        assertThat(response.getPhoneNumber()).isEqualTo("0901234567");
        assertThat(response.getAvatarUrl()).isEqualTo("https://example.com/old.png");
        assertThat(response.getDefaultCurrency()).isEqualTo("VND");
        assertThat(response.getLanguage()).isEqualTo("vi");
        assertThat(response.getTimezone()).isEqualTo("Asia/Ho_Chi_Minh");
    }

    @Test
    void updateCurrentUser_whenUserNotFound_throwsUsernameNotFoundException() {
        UserUpdateRequest request = UserUpdateRequest.builder().fullName("Test").build();
        when(usersRepository.findByUsernameAndDeletedAtIsNull("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> userService.updateCurrentUser("missing", request))
                .isInstanceOf(UsernameNotFoundException.class);

        verify(usersRepository, never()).save(any());
    }

    // ==================== changePassword ====================

    @Test
    void changePassword_whenValid_encodesNewPasswordAndSaves() {
        ChangePasswordRequest request = ChangePasswordRequest.builder()
                .currentPassword("oldPass123")
                .newPassword("newPass456")
                .confirmPassword("newPass456")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("oldPass123", "encoded-old-pass")).thenReturn(true);
        when(passwordEncoder.encode("newPass456")).thenReturn("encoded-new-pass");
        when(usersRepository.save(any(Users.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse response = userService.changePassword("alice", request);

        assertThat(user.getPassword()).isEqualTo("encoded-new-pass");
        assertThat(response.getUsername()).isEqualTo("alice");
        verify(usersRepository).save(user);
    }

    @Test
    void changePassword_whenCurrentPasswordIncorrect_throwsBadCredentialsException() {
        ChangePasswordRequest request = ChangePasswordRequest.builder()
                .currentPassword("wrongPass")
                .newPassword("newPass456")
                .confirmPassword("newPass456")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrongPass", "encoded-old-pass")).thenReturn(false);

        assertThatThrownBy(() -> userService.changePassword("alice", request))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessage("Current password is incorrect");

        verify(usersRepository, never()).save(any());
    }

    @Test
    void changePassword_whenConfirmPasswordMismatch_throwsIllegalArgumentException() {
        ChangePasswordRequest request = ChangePasswordRequest.builder()
                .currentPassword("oldPass123")
                .newPassword("newPass456")
                .confirmPassword("different789")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("oldPass123", "encoded-old-pass")).thenReturn(true);

        assertThatThrownBy(() -> userService.changePassword("alice", request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("New password and confirm password do not match");

        verify(usersRepository, never()).save(any());
    }

    @Test
    void changePassword_whenUserNotFound_throwsUsernameNotFoundException() {
        ChangePasswordRequest request = ChangePasswordRequest.builder()
                .currentPassword("oldPass123")
                .newPassword("newPass456")
                .confirmPassword("newPass456")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> userService.changePassword("missing", request))
                .isInstanceOf(UsernameNotFoundException.class);

        verify(usersRepository, never()).save(any());
    }

    // ==================== uploadAvatar / deleteAvatar ====================

    @Test
    void uploadAvatar_whenValid_storesNewAvatarDeletesOldAndSavesUser() {
        MockMultipartFile file = new MockMultipartFile("file", "avatar.png", "image/png", new byte[]{1, 2, 3});
        String previousUrl = "/api/v1/users/avatars/11111111-1111-1111-1111-111111111111.png";
        String newUrl = "/api/v1/users/avatars/22222222-2222-2222-2222-222222222222.png";
        user.setAvatarUrl(previousUrl);

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(avatarStorageService.storeAvatar(file)).thenReturn(newUrl);
        when(usersRepository.save(any(Users.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse response = userService.uploadAvatar("alice", file);

        assertThat(response.getAvatarUrl()).isEqualTo(newUrl);
        verify(avatarStorageService).deleteAvatarByUrl(previousUrl);
        verify(usersRepository).save(user);
    }

    @Test
    void deleteAvatar_whenExists_clearsAvatarUrlAndDeletesStoredFile() {
        String previousUrl = "/api/v1/users/avatars/11111111-1111-1111-1111-111111111111.png";
        user.setAvatarUrl(previousUrl);

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(usersRepository.save(any(Users.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse response = userService.deleteAvatar("alice");

        assertThat(response.getAvatarUrl()).isNull();
        verify(avatarStorageService).deleteAvatarByUrl(previousUrl);
        verify(usersRepository).save(user);
    }
}
