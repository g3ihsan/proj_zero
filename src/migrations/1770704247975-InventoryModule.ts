import { MigrationInterface, QueryRunner } from "typeorm";

export class InventoryModule1770704247975 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`inventory_item\` (
        \`id\`                INT           NOT NULL AUTO_INCREMENT,
        \`part_number\`       VARCHAR(50)   NOT NULL,
        \`category\`          VARCHAR(100)  NOT NULL,
        \`description\`       VARCHAR(255)  NOT NULL,
        \`unit\`              VARCHAR(50)   NOT NULL,
        \`price\`             DECIMAL(10,2) NOT NULL,
        \`is_mobile_preload\` TINYINT(1)    NOT NULL DEFAULT 0,
        \`created_at\`        DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\`        DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
                              ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_inventory_part_number\` (\`part_number\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  }


   public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_item\``);
  }

}
