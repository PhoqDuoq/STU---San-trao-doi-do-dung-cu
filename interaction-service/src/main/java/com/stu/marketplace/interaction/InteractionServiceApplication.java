package com.stu.marketplace.interaction;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.data.redis.RedisAutoConfiguration;

/**
 * Interaction & Social Microservice entry point.
 * Manages item comments, reviews, favorites, and chat messages on database `stu_interaction_db`.
 */
// Redis chỉ nạp qua ChatRedisConfig: để tự nạp thì REDIS_HOST trống làm service không lên được.
@SpringBootApplication(exclude = RedisAutoConfiguration.class)
public class InteractionServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(InteractionServiceApplication.class, args);
    }
}
