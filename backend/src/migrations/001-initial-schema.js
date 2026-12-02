const { Sequelize } = require("sequelize")

const now = {
  type: Sequelize.DATE,
  allowNull: false,
  defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
}

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable("users", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(120), allowNull: false },
      email: { type: Sequelize.STRING(180), allowNull: false, unique: true },
      password_hash: { type: Sequelize.STRING(255), allowNull: false },
      role: { type: Sequelize.ENUM("admin", "manager"), allowNull: false, defaultValue: "manager" },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("suppliers", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(160), allowNull: false, unique: true },
      contact: { type: Sequelize.STRING(200), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("plants", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(160), allowNull: false, unique: true },
      location: { type: Sequelize.STRING(200), allowNull: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("die_types", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(160), allowNull: false, unique: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("process_stages", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(160), allowNull: false },
      order_no: { type: Sequelize.INTEGER, allowNull: false, unique: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("fail_reasons", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(160), allowNull: false, unique: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("material_batches", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      supplier_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "suppliers", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      plant_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "plants", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      batch_no: { type: Sequelize.STRING(80), allowNull: false },
      material_type: { type: Sequelize.STRING(120), allowNull: false },
      received_date: { type: Sequelize.DATEONLY, allowNull: true },
      quantity: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
      unit: { type: Sequelize.STRING(20), allowNull: true },
      status: {
        type: Sequelize.ENUM("active", "quarantined", "closed"),
        allowNull: false,
        defaultValue: "active",
      },
      remarks: { type: Sequelize.TEXT, allowNull: true },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("jobs", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      job_no: { type: Sequelize.STRING(80), allowNull: false, unique: true },
      die_type_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "die_types", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      plant_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "plants", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      material_batch_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "material_batches", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      current_stage_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "process_stages", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
      },
      created_by: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "users", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      status: {
        type: Sequelize.ENUM("in_progress", "completed", "failed"),
        allowNull: false,
        defaultValue: "in_progress",
      },
      notes: { type: Sequelize.TEXT, allowNull: true },
      current_stage_started_at: { type: Sequelize.DATE, allowNull: true },
      finished_at: { type: Sequelize.DATE, allowNull: true },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("job_stage_logs", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      job_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "jobs", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      stage_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "process_stages", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      performed_by: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "users", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      fail_reason_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "fail_reasons", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
      },
      result: { type: Sequelize.ENUM("pass", "fail"), allowNull: false },
      fail_note: { type: Sequelize.TEXT, allowNull: true },
      attempt_no: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      started_at: { type: Sequelize.DATE, allowNull: false },
      completed_at: { type: Sequelize.DATE, allowNull: false },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("imported_dies", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      ref_no: { type: Sequelize.STRING(80), allowNull: false, unique: true },
      die_type: { type: Sequelize.STRING(160), allowNull: false },
      source: { type: Sequelize.STRING(200), allowNull: true },
      import_date: { type: Sequelize.DATEONLY, allowNull: true },
      quantity: { type: Sequelize.INTEGER, allowNull: true },
      status: { type: Sequelize.STRING(40), allowNull: false, defaultValue: "in_stock" },
      remarks: { type: Sequelize.TEXT, allowNull: true },
      created_at: now,
      updated_at: now,
    })

    await queryInterface.createTable("audit_logs", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "users", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
      },
      action: { type: Sequelize.STRING(40), allowNull: false },
      entity: { type: Sequelize.STRING(60), allowNull: false },
      entity_id: { type: Sequelize.INTEGER, allowNull: true },
      old_value: { type: Sequelize.JSONB, allowNull: true },
      new_value: { type: Sequelize.JSONB, allowNull: true },
      created_at: now,
    })

    // Business rules enforced by the data tier.
    await queryInterface.addIndex("material_batches", ["supplier_id", "batch_no"], {
      unique: true,
      name: "material_batches_supplier_batch_unique",
    })
    await queryInterface.addIndex("job_stage_logs", ["job_id", "stage_id", "attempt_no"], {
      unique: true,
      name: "job_stage_logs_job_stage_attempt_unique",
    })
    await queryInterface.addIndex("jobs", ["material_batch_id"], { name: "jobs_batch_idx" })
    await queryInterface.addIndex("jobs", ["status"], { name: "jobs_status_idx" })
    await queryInterface.addIndex("jobs", ["created_at"], { name: "jobs_created_at_idx" })
    await queryInterface.addIndex("job_stage_logs", ["job_id"], { name: "logs_job_idx" })
    await queryInterface.addIndex("job_stage_logs", ["stage_id", "result"], {
      name: "logs_stage_result_idx",
    })
    await queryInterface.addIndex("audit_logs", ["created_at"], { name: "audit_created_at_idx" })
  },

  async down(queryInterface) {
    await queryInterface.dropTable("audit_logs")
    await queryInterface.dropTable("imported_dies")
    await queryInterface.dropTable("job_stage_logs")
    await queryInterface.dropTable("jobs")
    await queryInterface.dropTable("material_batches")
    await queryInterface.dropTable("fail_reasons")
    await queryInterface.dropTable("process_stages")
    await queryInterface.dropTable("die_types")
    await queryInterface.dropTable("plants")
    await queryInterface.dropTable("suppliers")
    await queryInterface.dropTable("users")
  },
}
