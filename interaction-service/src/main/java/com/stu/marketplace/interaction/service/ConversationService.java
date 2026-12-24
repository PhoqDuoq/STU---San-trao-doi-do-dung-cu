package com.stu.marketplace.interaction.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.interaction.dto.*;
import com.stu.marketplace.interaction.entity.Conversation;
import com.stu.marketplace.interaction.entity.Message;
import com.stu.marketplace.interaction.repository.ConversationRepository;
import com.stu.marketplace.interaction.repository.MessageRepository;
import com.stu.marketplace.interaction.client.IdentityUserClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Cuộc trò chuyện giữa người mua và người bán về một tin; người bán đánh dấu hoàn tất khi đã giao đồ. */
@Slf4j
@Service
@RequiredArgsConstructor
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final IdentityUserClient identityUserClient;

    @Transactional
    public ConversationResponse startOrGetConversation(Long buyerId, CreateConversationRequest request) {
        if (buyerId.equals(request.getSellerId())) {
            throw new AppException(ErrorCode.CANNOT_CHAT_WITH_SELF);
        }

        Conversation conversation = conversationRepository
                .findByListingIdAndBuyerIdAndSellerId(request.getListingId(), buyerId, request.getSellerId())
                .orElseGet(() -> {
                    identityUserClient.requireActive(buyerId, request.getSellerId());
                    Conversation newConv = Conversation.builder()
                            .listingId(request.getListingId())
                            .buyerId(buyerId)
                            .sellerId(request.getSellerId())
                            .lastMessageAt(LocalDateTime.now())
                            .build();
                    Conversation saved = conversationRepository.save(newConv);
                    log.info("Started new conversation {} between buyer {} and seller {} for listing {}",
                            saved.getId(), buyerId, request.getSellerId(), request.getListingId());
                    return saved;
                });

        return mapToResponse(conversation, buyerId);
    }

    @Transactional(readOnly = true)
    public ResponseStatsResponse getResponseStats(Long sellerId) {
        LocalDateTime since = LocalDateTime.now().minusDays(90);
        return ResponseStatsResponse.of(
                conversationRepository.countBySellerIdAndCreatedAtGreaterThanEqual(sellerId, since),
                conversationRepository.countRespondedBySeller(sellerId, since));
    }

    @Transactional(readOnly = true)
    public PagedResponse<ConversationResponse> getMyConversations(Long userId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<Conversation> conversationPage = conversationRepository.findByUserParticipation(userId, pageable);

        List<Long> ids = conversationPage.getContent().stream().map(Conversation::getId).toList();
        Map<Long, Message> last = ids.isEmpty() ? Map.of() : messageRepository.findLastOfEach(ids).stream()
                .collect(Collectors.toMap(m -> m.getConversation().getId(), m -> m));
        Map<Long, Long> unread = ids.isEmpty() ? Map.of() : messageRepository.countUnreadOfEach(ids, userId).stream()
                .collect(Collectors.toMap(r -> (Long) r[0], r -> (Long) r[1]));
        List<ConversationResponse> content = conversationPage.getContent().stream()
                .map(c -> toResponse(c, last.get(c.getId()), unread.getOrDefault(c.getId(), 0L)))
                .collect(Collectors.toList());

        return PagedResponse.<ConversationResponse>builder()
                .content(content)
                .page(conversationPage.getNumber())
                .size(conversationPage.getSize())
                .totalElements(conversationPage.getTotalElements())
                .totalPages(conversationPage.getTotalPages())
                .last(conversationPage.isLast())
                .build();
    }

    @Transactional(readOnly = true)
    public ConversationResponse getConversationDetails(Long userId, Long conversationId) {
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new AppException(ErrorCode.CONVERSATION_NOT_FOUND));

        if (!conversation.getBuyerId().equals(userId) && !conversation.getSellerId().equals(userId)) {
            throw new AppException(ErrorCode.FORBIDDEN, "Access denied: you are not a participant in this conversation");
        }

        return mapToResponse(conversation, userId);
    }

    /** Người bán xác nhận đã bán tin cho người mua của cuộc trò chuyện. Gọi lại là no-op. */
    @Transactional
    public ConversationResponse completeConversation(Long userId, Long conversationId) {
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new AppException(ErrorCode.CONVERSATION_NOT_FOUND));
        if (!conversation.getSellerId().equals(userId)) {
            throw new AppException(ErrorCode.FORBIDDEN, "Only the seller can mark this conversation as completed");
        }
        if (conversation.getCompletedAt() == null) {
            if (conversationRepository.existsByListingIdAndCompletedAtIsNotNullAndIdNot(conversation.getListingId(), conversationId)) {
                throw new AppException(ErrorCode.CONFLICT, "This listing has already been sold to another buyer");
            }
            conversation.setCompletedAt(LocalDateTime.now());
            conversationRepository.save(conversation);
        }
        return mapToResponse(conversation, userId);
    }

    /** Người đã nhắn về một tin của tôi, để chọn người mua khi đánh dấu đã bán. */
    @Transactional(readOnly = true)
    public List<BuyerCandidateResponse> getBuyerCandidates(Long sellerId, Long listingId) {
        return conversationRepository.findByListingIdAndSellerIdOrderByLastMessageAtDesc(listingId, sellerId).stream()
                .map(c -> new BuyerCandidateResponse(c.getId(), c.getBuyerId(), c.getLastMessageAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse getTotalUnreadCount(Long userId) {
        long count = messageRepository.countTotalUnreadMessagesForUser(userId);
        return UnreadCountResponse.builder().unreadCount(count).build();
    }

    private ConversationResponse mapToResponse(Conversation conversation, Long currentUserId) {
        return toResponse(conversation,
                messageRepository.findTopByConversationIdOrderByCreatedAtDesc(conversation.getId()).orElse(null),
                messageRepository.countUnreadMessagesByConversation(conversation.getId(), currentUserId));
    }

    private static ConversationResponse toResponse(Conversation conversation, Message lastMessage, long unreadCount) {
        return ConversationResponse.builder()
                .id(conversation.getId())
                .listingId(conversation.getListingId())
                .buyerId(conversation.getBuyerId())
                .sellerId(conversation.getSellerId())
                .lastMessageAt(conversation.getLastMessageAt())
                .createdAt(conversation.getCreatedAt())
                .lastMessage(lastMessage == null ? null : MessageResponse.of(lastMessage))
                .unreadCount(unreadCount)
                .completedAt(conversation.getCompletedAt())
                .build();
    }
}
