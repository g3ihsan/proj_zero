import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * InventoryItem entity.
 *
 * Multi-tenant note: This project uses a per-company dynamic table pattern
 * (e.g. `COMP-001_inventory`).  The entity below is used for TypeORM type
 * safety and schema reference only; raw queries use the dynamic table name
 * resolved from the authenticated user's Comp_Story_id / story_id.
 *
 * Column mapping (UI ↔ DB):
 *  Part Number      → part_number   (unique per company table)
 *  Category         → category
 *  Description      → description
 *  Unit             → unit
 *  Price            → price         (DECIMAL 10,2)
 *  Preload to Mobile → is_mobile_preload (BOOLEAN, default false)
 */
@Entity({ name: 'inventory_item' })
@Index(['part_number'], { unique: true }) // global unique helper for TypeORM DX
export class InventoryItem {
  @PrimaryGeneratedColumn()
  id: number;

  /**
   * Unique identifier for the inventory item (e.g. "PN-001").
   * Required & unique (enforced at DB level with a UNIQUE constraint in the
   * dynamic per-company table).
   */
  @Column({ length: 50 })
  part_number: string;

  /** e.g. "Electrical", "Plumbing", "Hardware" */
  @Column({ length: 100 })
  category: string;

  /** Human-readable description, e.g. "Copper pipe" */
  @Column({ length: 255 })
  description: string;

  /** Unit of measure, e.g. "m", "Each" */
  @Column({ length: 50 })
  unit: string;

  /**
   * Item price. Stored as DECIMAL(10,2) for monetary accuracy.
   * Validated as a positive numeric value at the DTO layer.
   */
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  /**
   * User Story 1.4 — Preload to Mobile.
   * When true, the item is included in the mobile app's preloaded item list.
   * Does NOT affect estimation, pricing logic, or job creation.
   */
  @Column({ default: false, name: 'is_mobile_preload' })
  is_mobile_preload: boolean;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}