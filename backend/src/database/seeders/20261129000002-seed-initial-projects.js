'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface) {
    const [existing] = await queryInterface.sequelize.query('SELECT id FROM projects LIMIT 1;');
    if (existing.length > 0) return;

    const now = new Date();
    await queryInterface.bulkInsert('projects', [
      {
        uuid: uuidv4(),
        code: 'ARD-001',
        name: 'AR Capital',
        location: 'Guntur — Phase 1',
        phase: 'Phase 1',
        description: 'Residential & commercial development at Guntur',
        status: 'In Progress',
        created_at: now,
        updated_at: now
      },
      {
        uuid: uuidv4(),
        code: 'ARD-002',
        name: 'AR Enclave',
        location: 'Guntur — Phase 2',
        phase: 'Phase 2',
        description: 'Upcoming residential enclave at Guntur',
        status: 'Upcoming',
        created_at: now,
        updated_at: now
      }
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('projects', { code: ['ARD-001', 'ARD-002'] });
  }
};