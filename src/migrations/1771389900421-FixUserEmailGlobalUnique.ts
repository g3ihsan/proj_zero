import { MigrationInterface, QueryRunner } from "typeorm";

export class FixUserEmailGlobalUnique1771389900421 implements MigrationInterface {

    name = 'FixUserEmailGlobalUnique1771389900421';

  public async up(queryRunner: QueryRunner): Promise<void> {

    // Check if global email unique constraint already exists
    const indexes = await queryRunner.query(`
      SELECT INDEX_NAME, COLUMN_NAME
      FROM INFORMATION_SCHEMA.STATISTICS
      WHERE TABLE_NAME = 'user'
        AND TABLE_SCHEMA = DATABASE()
        AND COLUMN_NAME = 'email'
        AND NON_UNIQUE = 0
    `);

    console.log('Current email indexes:', indexes);

    // Check if IDX_email_company composite constraint exists
    const hasCompositeEmailConstraint = indexes.some(
      (idx: any) => idx.INDEX_NAME === 'IDX_email_company'
    );

    if (hasCompositeEmailConstraint) {
      console.log('Removing composite constraint (email, Comp_Story_id)...');
      
      try {
        await queryRunner.query(`
          ALTER TABLE \`user\` 
          DROP INDEX \`IDX_email_company\`
        `);
        console.log('Composite email constraint removed');
      } catch (error) {
        console.log('Could not drop composite constraint:', error.message);
      }
    }

    // Add global unique constraint on email
    console.log('Adding global unique constraint on email...');
    
    await queryRunner.query(`
      ALTER TABLE \`user\` 
      ADD UNIQUE INDEX \`UQ_user_email\` (\`email\`)
    `);
    
    console.log('Global unique constraint added: UQ_user_email');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {

    // Remove global unique constraint
    try {
      await queryRunner.query(`
        ALTER TABLE \`user\` 
        DROP INDEX \`UQ_user_email\`
      `);
      console.log('Removed global unique constraint');
    } catch (error) {
      console.log('Could not drop global constraint:', error.message);
    }

    // Add back composite unique constraint
    await queryRunner.query(`
      ALTER TABLE \`user\` 
      ADD UNIQUE INDEX \`IDX_email_company\` (\`email\`, \`Comp_Story_id\`)
    `);
    
    console.log('Restored composite unique constraint (email, Comp_Story_id)');
  }

}
