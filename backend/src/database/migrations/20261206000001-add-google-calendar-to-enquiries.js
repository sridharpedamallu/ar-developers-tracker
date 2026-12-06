'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('enquiries', 'google_calendar_event_id', {
      type: Sequelize.STRING(255),
      allowNull: true,
      defaultValue: null
    });
    await queryInterface.addColumn('enquiries', 'google_calendar_event_link', {
      type: Sequelize.STRING(512),
      allowNull: true,
      defaultValue: null
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('enquiries', 'google_calendar_event_link');
    await queryInterface.removeColumn('enquiries', 'google_calendar_event_id');
  }
};