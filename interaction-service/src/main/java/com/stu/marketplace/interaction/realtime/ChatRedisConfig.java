package com.stu.marketplace.interaction.realtime;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.boot.autoconfigure.data.redis.RedisAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/** Chỉ bật khi có REDIS_HOST: mỗi instance nghe chung một kênh rồi báo cho các trình duyệt đang nối vào nó. */
@Slf4j
@Configuration
@ConditionalOnExpression("!'${stu.chat.redis-host:}'.isBlank()")
@Import(RedisAutoConfiguration.class)
public class ChatRedisConfig {

    @Bean
    RedisMessageListenerContainer chatListener(RedisConnectionFactory connectionFactory, ChatSocket chatSocket) {
        // Mặc định Redis chưa bật lúc khởi động thì cả service không lên được; ở đây cho lên rồi thử nối lại.
        RedisMessageListenerContainer container = new RedisMessageListenerContainer() {
            @Override
            public void start() {
                try {
                    super.start();
                } catch (RuntimeException ex) {
                    log.warn("Chưa nối được Redis, thử lại sau 5 giây: {}", ex.getMessage());
                    stop();
                    CompletableFuture.delayedExecutor(5, TimeUnit.SECONDS).execute(this::start);
                }
            }
        };
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener((message, pattern) -> chatSocket.deliver(ChatChanged.parse(new String(message.getBody()))),
                new ChannelTopic(ChatSocket.CHANNEL));
        return container;
    }
}
