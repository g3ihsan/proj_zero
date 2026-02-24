import { MigrationInterface, QueryRunner } from "typeorm";

export class RefactorUserProfileTable1771819570693 implements MigrationInterface {

    name = 'RefactorUserProfileTable1771819570693';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`user_profile\``);

    await queryRunner.query(`
      CREATE TABLE \`user_profile\` (
        \`id\`          BIGINT       NOT NULL AUTO_INCREMENT,
        \`comp_id\`     BIGINT       NULL,
        \`user_id\`     BIGINT       NOT NULL,
        \`name\`        VARCHAR(255) NULL,
        \`email\`       VARCHAR(255) NULL,
        \`phone\`       VARCHAR(50)  NULL,
        \`created_at\`  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\`  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\`  TIMESTAMP    NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`UQ_user_profile_user_id_comp_id\` (\`user_id\`, \`comp_id\`),
        UNIQUE KEY \`UQ_user_profile_email\` (\`email\`),
        INDEX \`IDX_user_profile_comp_id\` (\`comp_id\`),
        INDEX \`IDX_user_profile_user_id\` (\`user_id\`),
        CONSTRAINT \`FK_user_profile_comp_id\`
          FOREIGN KEY (\`comp_id\`) REFERENCES \`company\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT \`FK_user_profile_user_id\`
          FOREIGN KEY (\`user_id\`) REFERENCES \`user\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`user_profile\``);

    await queryRunner.query(`
      CREATE TABLE \`user_profile\` (
        \`id\`            INT          NOT NULL AUTO_INCREMENT,
        \`Story_id\`      VARCHAR(255) NOT NULL,
        \`name\`          VARCHAR(255) NOT NULL,
        \`email\`         VARCHAR(255) NOT NULL,
        \`phone\`         VARCHAR(50)  NULL,
        \`Comp_Story_id\` VARCHAR(255) NULL,
        \`role\`          INT          NOT NULL,
        \`createdAt\`     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updatedAt\`     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`UQ_user_profile_story_id\` (\`Story_id\`),
        UNIQUE KEY \`UQ_user_profile_email\`    (\`email\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

}
