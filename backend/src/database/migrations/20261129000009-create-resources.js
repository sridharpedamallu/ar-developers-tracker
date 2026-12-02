'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('resources', {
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
      title: {
        type: Sequelize.STRING(200),
        allowNull: false
      },
      category: {
        type: Sequelize.STRING(80),
        allowNull: false,
        defaultValue: 'House Plan / Architectural'
      },
      document_date: {
        type: Sequelize.DATEONLY,
        allowNull: false
      },
      version_ref: {
        type: Sequelize.STRING(120),
        allowNull: true
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      original_name: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      mime_type: {
        type: Sequelize.STRING(120),
        allowNull: false
      },
      file_size: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false
      },
      storage_provider: {
        type: Sequelize.STRING(32),
        allowNull: false,
        defaultValue: 'local'
      },
      storage_key: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      uploaded_by: {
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

    await queryInterface.addIndex('resources', ['project_id', 'category', 'deleted_at'], {
      name: 'idx_resources_project_category'
    });
    await queryInterface.addIndex('resources', ['project_id', 'document_date'], {
      name: 'idx_resources_project_date'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('resources');
  }
};