import { MigrationInterface, QueryRunner } from "typeorm";

export class RefactorInventoryTables1771835853095 implements MigrationInterface {

  name = 'RefactorInventoryTables1771835853095';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_logs\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_deleted\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_item\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_category\``);

    await queryRunner.query(`
      CREATE TABLE \`inventory_item\` (
        \`id\`               BIGINT          NOT NULL AUTO_INCREMENT,
        \`comp_id\`          BIGINT          NOT NULL,
        \`part_number\`      VARCHAR(50)     NOT NULL,
        \`category\`         VARCHAR(100)    NOT NULL,
        \`description\`      VARCHAR(255)    NOT NULL,
        \`unit\`             VARCHAR(50)     NOT NULL,
        \`price\`            DECIMAL(10,2)   NOT NULL,
        \`is_mobile_preload\` TINYINT        NOT NULL DEFAULT 0,
        \`status\`           TINYINT(1)      NOT NULL DEFAULT 1,
        \`created_at\`       TIMESTAMP(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\`       TIMESTAMP(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\`       TIMESTAMP       NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_inventory_item_comp_id\` (\`comp_id\`),
        CONSTRAINT \`FK_inventory_item_comp_id\`
          FOREIGN KEY (\`comp_id\`) REFERENCES \`company\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE \`inventory_category\` (
        \`id\`          BIGINT       NOT NULL AUTO_INCREMENT,
        \`name\`        VARCHAR(100) NOT NULL,
        \`comp_id\`     BIGINT       NOT NULL,
        \`status\`      TINYINT(1)   NOT NULL DEFAULT 1,
        \`created_at\`  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\`  TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\`  TIMESTAMP    NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_inventory_category_comp_id\` (\`comp_id\`),
        CONSTRAINT \`FK_inventory_category_comp_id\`
          FOREIGN KEY (\`comp_id\`) REFERENCES \`company\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE \`inventory_logs\` (
        \`id\`            BIGINT       NOT NULL AUTO_INCREMENT,
        \`comp_id\`       BIGINT       NOT NULL,
        \`inventory_id\`  BIGINT       NOT NULL,
        \`part_number\`   VARCHAR(50)  NOT NULL,
        \`action\`        VARCHAR(20)  NOT NULL,
        \`changed_by\`    VARCHAR(50)  NOT NULL,
        \`changes\`       TEXT         NULL,
        \`created_at\`    TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\`    TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\`    TIMESTAMP    NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_inventory_logs_comp_id\`      (\`comp_id\`),
        INDEX \`IDX_inventory_logs_inventory_id\` (\`inventory_id\`),
        CONSTRAINT \`FK_inventory_logs_comp_id\`
          FOREIGN KEY (\`comp_id\`) REFERENCES \`company\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT \`FK_inventory_logs_inventory_id\`
          FOREIGN KEY (\`inventory_id\`) REFERENCES \`inventory_item\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE \`inventory_deleted\` (
        \`id\`               BIGINT          NOT NULL AUTO_INCREMENT,
        \`comp_id\`          BIGINT          NOT NULL,
        \`part_number\`      VARCHAR(50)     NOT NULL,
        \`category\`         VARCHAR(100)    NOT NULL,
        \`description\`      VARCHAR(255)    NOT NULL,
        \`unit\`             VARCHAR(50)     NOT NULL,
        \`price\`            DECIMAL(10,2)   NOT NULL,
        \`is_mobile_preload\` TINYINT        NOT NULL DEFAULT 0,
        \`created_at\`       TIMESTAMP       NULL,
        \`updated_at\`       TIMESTAMP       NULL,
        \`deleted_at\`       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`deleted_by\`       VARCHAR(50)     NOT NULL,
        \`deleted_year\`     INT             NOT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_inventory_deleted_comp_id\` (\`comp_id\`),
        CONSTRAINT \`FK_inventory_deleted_comp_id\`
          FOREIGN KEY (\`comp_id\`) REFERENCES \`company\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_logs\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_deleted\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_item\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_category\``);
  }

}
