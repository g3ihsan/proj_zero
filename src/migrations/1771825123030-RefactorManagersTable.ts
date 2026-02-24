import { MigrationInterface, QueryRunner } from "typeorm";

export class RefactorManagersTable1771825123030 implements MigrationInterface {

  name = 'RefactorManagersTable1771825123030';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`managers\``);

    await queryRunner.query(`
      CREATE TABLE \`managers\` (
        \`id\`          BIGINT       NOT NULL AUTO_INCREMENT,
        \`story_id\`    VARCHAR(255) NOT NULL,
        \`user_id\`     BIGINT       NOT NULL,
        \`comp_id\`     BIGINT       NOT NULL,
        \`first_name\`  VARCHAR(255) NOT NULL,
        \`last_name\`   VARCHAR(255) NOT NULL,
        \`email\`       VARCHAR(255) NOT NULL,
        \`phone\`       VARCHAR(50)  NULL,
        \`status\`      TINYINT(1)   NOT NULL DEFAULT 1,
        \`created_at\`  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\`  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\`  TIMESTAMP    NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`UQ_managers_story_id_comp_id\` (\`story_id\`, \`comp_id\`),
        UNIQUE KEY \`UQ_managers_email\`            (\`email\`),
        INDEX \`IDX_managers_user_id\`  (\`user_id\`),
        INDEX \`IDX_managers_comp_id\`  (\`comp_id\`),
        CONSTRAINT \`FK_managers_user_id\`
          FOREIGN KEY (\`user_id\`) REFERENCES \`user\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT \`FK_managers_comp_id\`
          FOREIGN KEY (\`comp_id\`) REFERENCES \`company\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`managers\``);

    await queryRunner.query(`
      CREATE TABLE \`managers\` (
        \`id\`            INT          NOT NULL AUTO_INCREMENT,
        \`Story_id\`      VARCHAR(50)  NOT NULL,
        \`first_name\`    VARCHAR(255) NOT NULL,
        \`last_name\`     VARCHAR(255) NOT NULL,
        \`email\`         VARCHAR(255) NOT NULL,
        \`phone\`         VARCHAR(50)  NULL,
        \`comp_story_id\` VARCHAR(50)  NOT NULL,
        \`created_at\`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\`    DATETIME     NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`UQ_managers_story_comp\` (\`Story_id\`, \`comp_story_id\`),
        UNIQUE KEY \`UQ_managers_email\`      (\`email\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

}
