import { MigrationInterface, QueryRunner } from "typeorm";

export class RefactorUserTable1771581232749 implements MigrationInterface {

  name = 'RefactorUserTable1771581232749';

  public async up(queryRunner: QueryRunner): Promise<void> {

    await queryRunner.query(
      'ALTER TABLE `user` MODIFY `id` BIGINT NOT NULL AUTO_INCREMENT',
    );

    await queryRunner.query(
      'ALTER TABLE `user` DROP INDEX `UQ_user_story_company`'
    ).catch(() => {});

    await queryRunner.query(
      "ALTER TABLE `user` CHANGE `Story_id` `story_id` VARCHAR(255) NOT NULL DEFAULT 'AUTH-002'",
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `isActive` `status` TINYINT(1) NOT NULL DEFAULT 1',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `failedAttempts` `failed_attempts` INT NOT NULL DEFAULT 0',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `lockUntil` `lock_until` TIMESTAMP NULL DEFAULT NULL',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `refreshToken` `refresh_token` TEXT NULL DEFAULT NULL',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `createdAt` `created_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `updatedAt` `updated_at` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)',
    );

    await queryRunner.query(
      'ALTER TABLE `user` ADD COLUMN `comp_id` BIGINT NULL DEFAULT NULL',
    );

    await queryRunner.query(
      'ALTER TABLE `user` MODIFY COLUMN `comp_id` BIGINT NULL DEFAULT NULL AFTER `story_id`',
    );

    await queryRunner.query(
      'ALTER TABLE `user` ADD CONSTRAINT `FK_user_comp_id` FOREIGN KEY (`comp_id`) REFERENCES `company`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION',
    );

    await queryRunner.query(
      'ALTER TABLE `user` DROP COLUMN `Comp_Story_id`',
    );

    await queryRunner.query(
      'ALTER TABLE `user` ADD INDEX `IDX_user_role` (`role`)',
    );

    await queryRunner.query(
      'ALTER TABLE `user` ADD CONSTRAINT `FK_user_role_id` FOREIGN KEY (`role`) REFERENCES `roles`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION',
    );

    await queryRunner.query(
      'ALTER TABLE `user` ADD UNIQUE INDEX `UQ_user_story_id_comp_id` (`story_id`, `comp_id`)',
    );
  }


  public async down(queryRunner: QueryRunner): Promise<void> {

    await queryRunner.query(
      'ALTER TABLE `user` DROP INDEX `UQ_user_story_id_comp_id`',
    );

    await queryRunner.query(
      'ALTER TABLE `user` DROP FOREIGN KEY `FK_user_role_id`',
    ).catch(() => {});
    await queryRunner.query(
      'ALTER TABLE `user` DROP INDEX `IDX_user_role`',
    ).catch(() => {});

    await queryRunner.query(
      'ALTER TABLE `user` DROP FOREIGN KEY `FK_user_comp_id`',
    ).catch(() => {});

    await queryRunner.query(
      'ALTER TABLE `user` ADD COLUMN `Comp_Story_id` VARCHAR(255) NULL DEFAULT NULL',
    );

    await queryRunner.query(
      'ALTER TABLE `user` DROP COLUMN `comp_id`',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `updated_at` `updatedAt` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `created_at` `createdAt` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `refresh_token` `refreshToken` TEXT NULL DEFAULT NULL',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `lock_until` `lockUntil` TIMESTAMP NULL DEFAULT NULL',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `failed_attempts` `failedAttempts` INT NOT NULL DEFAULT 0',
    );

    await queryRunner.query(
      'ALTER TABLE `user` CHANGE `status` `isActive` TINYINT(1) NOT NULL DEFAULT 1',
    );

    await queryRunner.query(
      "ALTER TABLE `user` CHANGE `story_id` `Story_id` VARCHAR(255) NOT NULL DEFAULT 'AUTH-002'",
    );

    await queryRunner.query(
      'ALTER TABLE `user` ADD UNIQUE INDEX `UQ_user_story_company` (`Story_id`, `Comp_Story_id`)',
    );

    await queryRunner.query(
      'ALTER TABLE `user` MODIFY `id` INT NOT NULL AUTO_INCREMENT',
    );
  }
}