'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('expenses', {
      id: {
        type: Sequelize.BIGINT.UNSIGNED,
        autoIncrement: true,
        primaryKey: true
      },
      uuid: {
        type: Sequelize.CHAR(36),
        allowNull: false,
        unique: true
      },
      project_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      vendor_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true
      },
      vendor_name: {
        type: Sequelize.STRING(160),
        allowNull: true
      },
      expense_date: {
        type: Sequelize.DATEONLY,
        allowNull: false
      },
      category: {
        type: Sequelize.STRING(64),
        allowNull: false
      },
      purpose: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      amount: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false
      },
      payment_mode: {
        type: Sequelize.STRING(40),
        allowNull: false,
        defaultValue: 'UPI'
      },
      payment_status: {
        type: Sequelize.ENUM('Paid', 'Pending'),
        allowNull: false,
        defaultValue: 'Paid'
      },
      remarks: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      // Unified Material Purchase fields (ADR-003)
      material_name: {
        type: Sequelize.STRING(160),
        allowNull: true
      },
      quantity: {
        type: Sequelize.DECIMAL(12, 3),
        allowNull: true
      },
      unit: {
        type: Sequelize.STRING(40),
        allowNull: true
      },
      unit_rate: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: true
      },
      is_total_overridden: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      created_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP')
      },
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true
      }
    });

    await queryInterface.addIndex('expenses', ['project_id', 'expense_date', 'deleted_at'], {
      name: 'idx_expenses_project_date'
    });
    await queryInterface.addIndex('expenses', ['project_id', 'category'], {
      name: 'idx_expenses_project_category'
    });
    await queryInterface.addIndex('expenses', ['project_id', 'payment_status'], {
      name: 'idx_expenses_project_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('expenses');
  }
};