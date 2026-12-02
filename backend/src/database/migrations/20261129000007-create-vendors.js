'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('vendors', {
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
      name: {
        type: Sequelize.STRING(160),
        allowNull: false
      },
      contact_person: {
        type: Sequelize.STRING(120),
        allowNull: true
      },
      phone: {
        type: Sequelize.STRING(40),
        allowNull: true
      },
      email: {
        type: Sequelize.STRING(160),
        allowNull: true
      },
      gstin: {
        type: Sequelize.STRING(20),
        allowNull: true
      },
      vendor_type: {
        type: Sequelize.STRING(64),
        allowNull: false,
        defaultValue: 'Material supplier'
      },
      address: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      remarks: {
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

    await queryInterface.addIndex('vendors', ['name', 'deleted_at'], { name: 'idx_vendors_name_deleted' });
    await queryInterface.addIndex('vendors', ['vendor_type'], { name: 'idx_vendors_type' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('vendors');
  }
};