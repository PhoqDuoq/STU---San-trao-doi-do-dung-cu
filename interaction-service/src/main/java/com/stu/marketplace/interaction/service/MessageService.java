package com.stu.marketplace.interaction.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.interaction.dto.MessageResponse;
import com.stu.marketplace.interaction.dto.PagedResponse;
import com.stu.marketplace.interaction.dto.SendMessageRequest;
import com.stu.marketplace.interaction.entity.Conversation;
import com.stu.marketplace.interaction.entity.Message;
import com.stu.marketplace.interaction.entity.MessageType;
import com.stu.marketplace.interaction.repository.ConversationRepository;
import com.stu.marketplace.interaction.repository.MessageRepository;
import com.stu.marketplace.interaction.client.IdentityUserClient;
import com.stu.marketplace.interaction.realtime.ChatChanged;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

/** Gửi, đọc tin nhắn và tệp đính kèm trong một cuộc trò chuyện. */
@Slf4j
@Service
@RequiredArgsConstructor
public class MessageService {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final IdentityUserClient identityUserClient;
    private final ApplicationEventPublisher events;
    private final ChatFileService chatFileService;

    @Transactional
    public MessageResponse sendMessage(Long senderId, Long conversationId, SendMessageRequest request) {
        MessageType type = request.getMessageType() != null ? request.getMessageType() : MessageType.TEXT;
        if (type == MessageType.IMAGE || type == MessageType.FILE) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Ảnh và tệp phải gửi qua đường dẫn tải tệp.");
        }
        return save(requireSendable(senderId, conversationId), senderId, type, request.getContent().trim());
    }

    /** Kiểm tra quyền trước rồi mới ghi tệp ra đĩa. */
    @Transactional
    public MessageResponse sendAttachment(Long senderId, Long conversationId, MultipartFile file) {
        Conversation conversation = requireSendable(senderId, conversationId);
        ChatFileService.Stored stored = chatFileService.store(file);
        return save(conversation, senderId, stored.type(), stored.content());
    }

    @Transactional(readOnly = true)
    public ChatFileService.Download getAttachment(Long userId, Long conversationId, Long messageId) {
        Message message = messageRepository.findById(messageId)
                .filter(m -> m.getConversation().getId().equals(conversationId))
                .orElseThrow(() -> new AppException(ErrorCode.MESSAGE_NOT_FOUND));
        Conversation conversation = message.getConversation();
        if (!conversation.getBuyerId().equals(userId) && !conversation.getSellerId().equals(userId)) {
            throw new AppException(ErrorCode.FORBIDDEN, "Access denied: you are not a participant in this conversation");
        }
        if (message.getMessageType() != MessageType.IMAGE && message.getMessageType() != MessageType.FILE) throw new AppException(ErrorCode.NOT_FOUND);
        return chatFileService.load(message.getContent());
    }

    private Conversation requireSendable(Long senderId, Long conversationId) {
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new AppException(ErrorCode.CONVERSATION_NOT_FOUND));

        if (!conversation.getBuyerId().equals(senderId) && !conversation.getSellerId().equals(senderId)) {
            throw new AppException(ErrorCode.FORBIDDEN, "Access denied: you are not a participant in this conversation");
        }
        identityUserClient.requireActive(senderId,
                conversation.getBuyerId().equals(senderId) ? conversation.getSellerId() : conversation.getBuyerId());
        return conversation;
    }

    private MessageResponse save(Conversation conversation, Long senderId, MessageType type, String content) {
        Long conversationId = conversation.getId();
        Message message = Message.builder()
                .conversation(conversation)
                .senderId(senderId)
                .messageType(type)
                .content(content)
                .isRead(false)
                .build();

        Message saved = messageRepository.save(message);

        conversation.setLastMessageAt(LocalDateTime.now());
        conversationRepository.save(conversation);
        events.publishEvent(new ChatChanged(conversationId, conversation.getBuyerId(), conversation.getSellerId()));

        log.info("User {} sent message {} in conversation {}", senderId, saved.getId(), conversationId);
        return MessageResponse.of(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<MessageResponse> getMessages(Long userId, Long conversationId, int page, int size) {
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new AppException(ErrorCode.CONVERSATION_NOT_FOUND));

        if (!conversation.getBuyerId().equals(userId) && !conversation.getSellerId().equals(userId)) {
            throw new AppException(ErrorCode.FORBIDDEN, "Access denied: you are not a participant in this conversation");
        }

        Pageable pageable = PageRequest.of(page, size);
        Page<Message> messagePage = messageRepository.findByConversationIdOrderByCreatedAtDesc(conversationId, pageable);

        List<MessageResponse> content = messagePage.getContent().stream()
                .map(MessageResponse::of)
                .collect(Collectors.toList());

        return PagedResponse.<MessageResponse>builder()
                .content(content)
                .page(messagePage.getNumber())
                .size(messagePage.getSize())
                .totalElements(messagePage.getTotalElements())
                .totalPages(messagePage.getTotalPages())
                .last(messagePage.isLast())
                .build();
    }

    @Transactional
    public void markAsRead(Long userId, Long conversationId) {
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new AppException(ErrorCode.CONVERSATION_NOT_FOUND));

        if (!conversation.getBuyerId().equals(userId) && !conversation.getSellerId().equals(userId)) {
            throw new AppException(ErrorCode.FORBIDDEN, "Access denied: you are not a participant in this conversation");
        }

        int updatedCount = messageRepository.markMessagesAsRead(conversationId, userId);
        // Không có gì đổi thì không báo, tránh hai trình duyệt đánh dấu và báo qua lại mãi.
        if (updatedCount > 0) events.publishEvent(new ChatChanged(conversationId, conversation.getBuyerId(), conversation.getSellerId()));
        log.info("User {} marked {} messages as read in conversation {}", userId, updatedCount, conversationId);
    }

}
