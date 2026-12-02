'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('enquiry_follow_ups', {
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
      enquiry_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'enquiries', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      action_type: {
        type: Sequelize.ENUM('Created', 'Call', 'Site Visit', 'Note', 'Snooze', 'Status Change'),
        allowNull: false,
        defaultValue: 'Note'
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      contacted_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      scheduled_next_at: {
        type: Sequelize.DATE,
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
      }
    });

    await queryInterface.addIndex('enquiry_follow_ups', ['enquiry_id', 'created_at'], {
      name: 'idx_enquiry_follow_ups_enquiry'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('enquiry_follow_ups');
  }
};