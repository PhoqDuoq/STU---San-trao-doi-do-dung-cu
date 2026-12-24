package com.stu.marketplace.interaction.dto;

import com.stu.marketplace.interaction.entity.Message;
import com.stu.marketplace.interaction.entity.MessageType;
import com.stu.marketplace.interaction.service.ChatFileService;
import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MessageResponse {

    private Long id;
    private Long conversationId;
    private Long senderId;
    private MessageType messageType;
    /** Tin IMAGE/FILE: tên gốc của tệp; tải tệp qua /{id}/messages/{messageId}/attachment. */
    private String content;
    private Boolean isRead;
    private LocalDateTime createdAt;

    public static MessageResponse of(Message message) {
        return builder()
                .id(message.getId())
                .conversationId(message.getConversation().getId())
                .senderId(message.getSenderId())
                .messageType(message.getMessageType())
                .content(ChatFileService.visibleContent(message.getMessageType(), message.getContent()))
                .isRead(message.getIsRead())
                .createdAt(message.getCreatedAt())
                .build();
    }
}
