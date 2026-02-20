import { MigrationInterface, QueryRunner } from "typeorm";

export class DropComp001InventoryTables1770787910602 implements MigrationInterface {

   public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`COMP-001_inventory_logs\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`COMP-001_inventory\``);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Optional: recreate minimal structure if rollback is needed
    await queryRunner.query(`
      CREATE TABLE \`COMP-001_inventory\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`inventory_id\` VARCHAR(20) NOT NULL,
        \`part_number\` VARCHAR(50) NOT NULL,
        \`category\` VARCHAR(100) NOT NULL,
        \`description\` VARCHAR(255) NOT NULL,
        \`unit\` VARCHAR(50) NOT NULL,
        \`price\` DECIMAL(10,2) NOT NULL,
        \`is_mobile_preload\` TINYINT(1) NOT NULL DEFAULT 0,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
          ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_inventory_id\` (\`inventory_id\`),
        UNIQUE KEY \`uq_part_number\` (\`part_number\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await queryRunner.query(`
      CREATE TABLE \`COMP-001_inventory_logs\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`inventory_id\` VARCHAR(20) NOT NULL,
        \`part_number\` VARCHAR(50) NOT NULL,
        \`action\` ENUM('CREATE','UPDATE','DELETE','PRELOAD_TOGGLE') NOT NULL,
        \`changed_by\` VARCHAR(100) NOT NULL,
        \`changes\` JSON NULL,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        KEY \`idx_inventory_id\` (\`inventory_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    }

}
