'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('audit_logs', {
      id: {
        type: Sequelize.BIGINT.UNSIGNED,
        autoIncrement: true,
        primaryKey: true
      },
      user_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      project_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true
      },
      entity_type: {
        type: Sequelize.STRING(64),
        allowNull: false
      },
      entity_id: {
        type: Sequelize.STRING(64),
        allowNull: false
      },
      action: {
        type: Sequelize.STRING(32),
        allowNull: false
      },
      before_json: {
        type: Sequelize.JSON,
        allowNull: true
      },
      after_json: {
        type: Sequelize.JSON,
        allowNull: true
      },
      ip_address: {
        type: Sequelize.STRING(64),
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });

    await queryInterface.addIndex('audit_logs', ['entity_type', 'entity_id'], { name: 'idx_audit_entity' });
    await queryInterface.addIndex('audit_logs', ['created_at'], { name: 'idx_audit_created_at' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('audit_logs');
  }
};