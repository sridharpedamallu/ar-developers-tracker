'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('enquiries', {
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
      customer_name: {
        type: Sequelize.STRING(150),
        allowNull: false
      },
      phone: {
        type: Sequelize.STRING(40),
        allowNull: false
      },
      email: {
        type: Sequelize.STRING(160),
        allowNull: true
      },
      enquiry_date: {
        type: Sequelize.DATEONLY,
        allowNull: false
      },
      interested_unit: {
        type: Sequelize.STRING(200),
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('New', 'Follow-up Scheduled', 'Site Visited', 'Converted', 'Closed'),
        allowNull: false,
        defaultValue: 'Follow-up Scheduled'
      },
      next_follow_up_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      last_contacted_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true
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

    await queryInterface.addIndex('enquiries', ['project_id', 'status', 'deleted_at'], {
      name: 'idx_enquiries_project_status'
    });
    await queryInterface.addIndex('enquiries', ['next_follow_up_at', 'deleted_at'], {
      name: 'idx_enquiries_next_followup'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('enquiries');
  }
};