import { MigrationInterface, QueryRunner } from "typeorm";

export class FixAllCompositeConstraints1771323805616 implements MigrationInterface {

   name = 'FixAllCompositeConstraints1771323805616';

  public async up(queryRunner: QueryRunner): Promise<void> {
    console.log('\n🔧 Fixing composite unique constraints across all tables...\n');

    // ============================================================================
    // 1. FIX USER TABLE - Story_id should be unique per company
    // ============================================================================
    console.log('1️⃣ Fixing user table...');
    
    // Drop global unique constraint on Story_id
    try {
      await queryRunner.query(`
        ALTER TABLE \`user\` 
        DROP INDEX \`IDX_965ac2459f95ed5f7b03b39eb5\`
      `);
      console.log('   ✓ Dropped global Story_id constraint');
    } catch (error) {
      console.log('   ⚠️  Story_id constraint not found or already dropped');
    }

    // Add composite unique constraint (Story_id, Comp_Story_id)
    await queryRunner.query(`
      ALTER TABLE \`user\` 
      ADD UNIQUE INDEX \`UQ_user_story_company\` (\`Story_id\`, \`Comp_Story_id\`)
    `);
    console.log('   ✓ Added composite constraint: (Story_id, Comp_Story_id)');

    // Note: email was already fixed in previous migration FixEmailUniqueConstraint
    console.log('   ✓ Email already fixed by previous migration\n');

    // ============================================================================
    // 2. FIX MANAGERS TABLE - Story_id should be unique per company
    // ============================================================================
    console.log('2️⃣ Fixing managers table...');
    
    // Drop global unique constraint on Story_id
    try {
      await queryRunner.query(`
        ALTER TABLE \`managers\` 
        DROP INDEX \`uq_manager_story_id\`
      `);
      console.log('   ✓ Dropped global Story_id constraint');
    } catch (error) {
      console.log('   ⚠️  Story_id constraint not found or already dropped');
    }

    // Add composite unique constraint (Story_id, comp_story_id)
    await queryRunner.query(`
      ALTER TABLE \`managers\` 
      ADD UNIQUE INDEX \`UQ_manager_story_company\` (\`Story_id\`, \`comp_story_id\`)
    `);
    console.log('   ✓ Added composite constraint: (Story_id, comp_story_id)\n');

    // ============================================================================
    // 3. FIX SUPERVISORS TABLE - Story_id should be unique per company
    // ============================================================================
    console.log('3️⃣ Fixing supervisors table...');
    
    // Drop global unique constraint on Story_id
    try {
      await queryRunner.query(`
        ALTER TABLE \`supervisors\` 
        DROP INDEX \`uq_supervisor_story_id\`
      `);
      console.log('   ✓ Dropped global Story_id constraint');
    } catch (error) {
      console.log('   ⚠️  Story_id constraint not found or already dropped');
    }

    // Add composite unique constraint (Story_id, comp_story_id)
    await queryRunner.query(`
      ALTER TABLE \`supervisors\` 
      ADD UNIQUE INDEX \`UQ_supervisor_story_company\` (\`Story_id\`, \`comp_story_id\`)
    `);
    console.log('   ✓ Added composite constraint: (Story_id, comp_story_id)\n');

    // ============================================================================
    // 4. FIX USER_PROFILE TABLE - Both Story_id and email per company
    // ============================================================================
    console.log('Fixing user_profile table...');
    
    // Find and drop all existing unique constraints
    const constraints = await queryRunner.query(`
      SELECT 
        CONSTRAINT_NAME,
        GROUP_CONCAT(COLUMN_NAME ORDER BY ORDINAL_POSITION) as columns
      FROM 
        INFORMATION_SCHEMA.KEY_COLUMN_USAGE
      WHERE 
        TABLE_NAME = 'user_profile'
        AND TABLE_SCHEMA = DATABASE()
        AND CONSTRAINT_NAME != 'PRIMARY'
      GROUP BY 
        CONSTRAINT_NAME
    `);

    for (const constraint of constraints) {
      try {
        console.log(`   Dropping: ${constraint.CONSTRAINT_NAME} (${constraint.columns})`);
        await queryRunner.query(`
          ALTER TABLE \`user_profile\` 
          DROP INDEX \`${constraint.CONSTRAINT_NAME}\`
        `);
      } catch (error) {
        console.log(`   ⚠️  Could not drop ${constraint.CONSTRAINT_NAME}`);
      }
    }

    // Add composite unique constraints
    await queryRunner.query(`
      ALTER TABLE \`user_profile\` 
      ADD UNIQUE INDEX \`UQ_user_profile_story_company\` (\`Story_id\`, \`Comp_Story_id\`)
    `);
    console.log('   ✓ Added composite constraint: (Story_id, Comp_Story_id)');

    await queryRunner.query(`
      ALTER TABLE \`user_profile\` 
      ADD UNIQUE INDEX \`UQ_user_profile_email_company\` (\`email\`, \`Comp_Story_id\`)
    `);
    console.log('   ✓ Added composite constraint: (email, Comp_Story_id)');

    // Add index on Comp_Story_id for better query performance
    await queryRunner.query(`
      ALTER TABLE \`user_profile\`
      ADD INDEX \`IDX_user_profile_company\` (\`Comp_Story_id\`)
    `);
    console.log('   ✓ Added index on Comp_Story_id\n');

    console.log('✅ All tables fixed successfully!\n');
    console.log('📊 Summary:');
    console.log('   - user: Story_id unique per company');
    console.log('   - managers: Story_id unique per company');
    console.log('   - supervisors: Story_id unique per company');
    console.log('   - user_profile: Story_id and email unique per company\n');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    console.log('\n⏪ Reverting composite constraints...\n');

    // Revert user_profile
    await queryRunner.query(`ALTER TABLE \`user_profile\` DROP INDEX \`UQ_user_profile_story_company\``);
    await queryRunner.query(`ALTER TABLE \`user_profile\` DROP INDEX \`UQ_user_profile_email_company\``);
    await queryRunner.query(`ALTER TABLE \`user_profile\` DROP INDEX \`IDX_user_profile_company\``);
    await queryRunner.query(`ALTER TABLE \`user_profile\` ADD UNIQUE INDEX (\`Story_id\`)`);
    await queryRunner.query(`ALTER TABLE \`user_profile\` ADD UNIQUE INDEX (\`email\`)`);

    // Revert supervisors
    await queryRunner.query(`ALTER TABLE \`supervisors\` DROP INDEX \`UQ_supervisor_story_company\``);
    await queryRunner.query(`ALTER TABLE \`supervisors\` ADD UNIQUE KEY \`uq_supervisor_story_id\` (\`Story_id\`)`);

    // Revert managers
    await queryRunner.query(`ALTER TABLE \`managers\` DROP INDEX \`UQ_manager_story_company\``);
    await queryRunner.query(`ALTER TABLE \`managers\` ADD UNIQUE KEY \`uq_manager_story_id\` (\`Story_id\`)`);

    // Revert user
    await queryRunner.query(`ALTER TABLE \`user\` DROP INDEX \`UQ_user_story_company\``);
    await queryRunner.query(`ALTER TABLE \`user\` ADD UNIQUE INDEX \`IDX_965ac2459f95ed5f7b03b39eb5\` (\`Story_id\`)`);

    console.log('✅ Migration reverted successfully!\n');
  }

}
