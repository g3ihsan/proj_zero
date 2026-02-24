import { MigrationInterface, QueryRunner } from "typeorm";

export class RefactorPasswordResetToken1771588885719 implements MigrationInterface {

   name = 'RefactorPasswordResetToken1771588885719';

  public async up(queryRunner: QueryRunner): Promise<void> {

    await queryRunner.query(`DROP TABLE IF EXISTS \`password_reset_token\``);

    await queryRunner.query(`
      CREATE TABLE \`password_reset_token\` (
        \`id\`           BIGINT       NOT NULL AUTO_INCREMENT,
        \`user_id\`      BIGINT       NOT NULL,
        \`hashed_token\` VARCHAR(255) NOT NULL,
        \`expires_at\`   DATETIME     NOT NULL,
        \`created_at\`   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_prt_user_id\` (\`user_id\`),
        CONSTRAINT \`FK_prt_user_id\`
          FOREIGN KEY (\`user_id\`) REFERENCES \`user\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {

    await queryRunner.query(`DROP TABLE IF EXISTS \`password_reset_token\``);

    await queryRunner.query(`
      CREATE TABLE \`password_reset_token\` (
        \`id\`           INT          NOT NULL AUTO_INCREMENT,
        \`Story_id\`     VARCHAR(255) NOT NULL,
        \`hashedToken\`  VARCHAR(255) NOT NULL,
        \`expiresAt\`    DATETIME     NOT NULL,
        \`createdAt\`    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

}
