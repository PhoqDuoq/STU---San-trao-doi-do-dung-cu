package com.stu.marketplace.interaction.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.interaction.dto.*;
import java.nio.charset.StandardCharsets;
import java.util.List;
import com.stu.marketplace.interaction.security.UserPrincipal;
import com.stu.marketplace.interaction.service.ChatFileService;
import com.stu.marketplace.interaction.service.ConversationService;
import com.stu.marketplace.interaction.service.MessageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/conversations")
@RequiredArgsConstructor
public class ConversationController {

    private final ConversationService conversationService;
    private final MessageService messageService;

    @PostMapping
    public ResponseEntity<ApiResponse<ConversationResponse>> startOrGetConversation(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateConversationRequest request) {
        ConversationResponse response = conversationService.startOrGetConversation(principal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.created(response));
    }

    @GetMapping("/user/{userId}/response-stats")
    public ResponseEntity<ApiResponse<ResponseStatsResponse>> getResponseStats(@PathVariable Long userId) {
        return ResponseEntity.ok(ApiResponse.success(conversationService.getResponseStats(userId)));
    }

    @GetMapping("/my-conversations")
    public ResponseEntity<ApiResponse<PagedResponse<ConversationResponse>>> getMyConversations(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        PagedResponse<ConversationResponse> response = conversationService.getMyConversations(principal.getId(), page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ConversationResponse>> getConversationDetails(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id) {
        ConversationResponse response = conversationService.getConversationDetails(principal.getId(), id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}/messages")
    public ResponseEntity<ApiResponse<PagedResponse<MessageResponse>>> getMessages(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        PagedResponse<MessageResponse> response = messageService.getMessages(principal.getId(), id, page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{id}/messages")
    public ResponseEntity<ApiResponse<MessageResponse>> sendMessage(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody SendMessageRequest request) {
        MessageResponse response = messageService.sendMessage(principal.getId(), id, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.created(response));
    }

    @PostMapping(value = "/{id}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<MessageResponse>> sendAttachment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.created(messageService.sendAttachment(principal.getId(), id, file)));
    }

    /** Luôn là attachment: mở thẳng link cũng chỉ tải về, không chạy trong trang. */
    @GetMapping("/{id}/messages/{messageId}/attachment")
    public ResponseEntity<Resource> getAttachment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @PathVariable Long messageId) {
        ChatFileService.Download file = messageService.getAttachment(principal.getId(), id, messageId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(file.name(), StandardCharsets.UTF_8).build().toString())
                .body(file.resource());
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<ApiResponse<Void>> markAsRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id) {
        messageService.markAsRead(principal.getId(), id);
        return ResponseEntity.ok(ApiResponse.success("Messages marked as read", null));
    }

    @PatchMapping("/{id}/complete")
    public ResponseEntity<ApiResponse<ConversationResponse>> completeConversation(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success(conversationService.completeConversation(principal.getId(), id)));
    }

    @GetMapping("/listing/{listingId}/buyers")
    public ResponseEntity<ApiResponse<List<BuyerCandidateResponse>>> getBuyerCandidates(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long listingId) {
        return ResponseEntity.ok(ApiResponse.success(conversationService.getBuyerCandidates(principal.getId(), listingId)));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<UnreadCountResponse>> getUnreadCount(
            @AuthenticationPrincipal UserPrincipal principal) {
        UnreadCountResponse response = conversationService.getTotalUnreadCount(principal.getId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
