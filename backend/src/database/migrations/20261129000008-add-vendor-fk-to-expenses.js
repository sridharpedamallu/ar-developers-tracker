'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addConstraint('expenses', {
      fields: ['vendor_id'],
      type: 'foreign key',
      name: 'fk_expenses_vendor_id',
      references: {
        table: 'vendors',
        field: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    });
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint('expenses', 'fk_expenses_vendor_id');
  }
};