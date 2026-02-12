import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInventoryIdToInventoryItem1770787051507 implements MigrationInterface {

  public async up(queryRunner: QueryRunner): Promise<void> {

    // 1. Add inventory_id column to inventory_item table
    await queryRunner.query(`
      ALTER TABLE \`inventory_item\`
      ADD COLUMN \`inventory_id\` VARCHAR(20) NULL
        COMMENT 'Permanent — never reused after deletion'
        AFTER \`id\`
    `);

    // 2. Backfill existing rows with a temporary inventory_id
    //    so the NOT NULL + UNIQUE constraint can be applied safely
    await queryRunner.query(`
      UPDATE \`inventory_item\`
      SET \`inventory_id\` = CONCAT('INV-', LPAD(id, 5, '0'))
      WHERE \`inventory_id\` IS NULL
    `);

    // 3. Now make it NOT NULL and UNIQUE
    await queryRunner.query(`
      ALTER TABLE \`inventory_item\`
      MODIFY COLUMN \`inventory_id\` VARCHAR(20) NOT NULL
        COMMENT 'Permanent — never reused after deletion',
      ADD UNIQUE KEY \`uq_inventory_id\` (\`inventory_id\`)
    `);

    // 4. Create the sequence counter table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`inventory_id_seq\` (
        \`id\`       INT NOT NULL DEFAULT 1,
        \`last_val\` INT NOT NULL DEFAULT 0,
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB
        COMMENT='Sequence counter for inventory_id — never resets'
    `);

    // 5. Seed the sequence with the current max so next ID doesn't collide
    await queryRunner.query(`
      INSERT INTO \`inventory_id_seq\` (id, last_val)
      SELECT 1, COALESCE(MAX(id), 0) FROM \`inventory_item\`
      ON DUPLICATE KEY UPDATE last_val = VALUES(last_val)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_id_seq\``);
    await queryRunner.query(`
      ALTER TABLE \`inventory_item\`
      DROP INDEX \`uq_inventory_id\`,
      DROP COLUMN \`inventory_id\`
    `);
  }
}