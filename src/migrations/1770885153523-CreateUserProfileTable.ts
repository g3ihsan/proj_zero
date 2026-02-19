import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateUserProfileTable1770885153523 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'user_profile',
        columns: [
          { name: 'id', type: 'int', isPrimary: true, isGenerated: true, generationStrategy: 'increment' },
          { name: 'Story_id', type: 'varchar', length: '255', isUnique: true },
          { name: 'name', type: 'varchar', length: '255', isNullable: false },
          { name: 'email', type: 'varchar', length: '255', isUnique: true },
          { name: 'phone', type: 'varchar', length: '50', isNullable: true },
          { name: 'Comp_Story_id', type: 'varchar', length: '255', isNullable: true },
          { name: 'role', type: 'int', isNullable: false },
          { name: 'createdAt', type: 'timestamp', default: 'CURRENT_TIMESTAMP' },
          { name: 'updatedAt', type: 'timestamp', default: 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' },
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('user_profile');
  }
}
