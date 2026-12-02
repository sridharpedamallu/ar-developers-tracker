'use strict';

const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    await queryInterface.bulkInsert('roles', [
      {
        name: 'Admin',
        description: 'Full read/write/import/export/backup/user management access across all projects',
        created_at: now,
        updated_at: now
      },
      {
        name: 'Staff',
        description: 'Read-only visibility across all projects and workspaces',
        created_at: now,
        updated_at: now
      }
    ], { ignoreDuplicates: true });

    const [roles] = await queryInterface.sequelize.query(
      "SELECT id FROM roles WHERE name = 'Admin' LIMIT 1;"
    );
    if (!roles.length) return;

    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@ardevelopers.local';
    const [existing] = await queryInterface.sequelize.query(
      'SELECT id FROM users WHERE email = :email LIMIT 1;',
      { replacements: { email: adminEmail } }
    );

    if (!existing.length) {
      const hash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'ChangeMe@12345', 12);
      await queryInterface.bulkInsert('users', [{
        uuid: uuidv4(),
        name: process.env.SEED_ADMIN_NAME || 'AR Administrator',
        email: adminEmail,
        password_hash: hash,
        role_id: roles[0].id,
        is_active: true,
        created_at: now,
        updated_at: now
      }]);
    }
  },

  async down(queryInterface) {
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@ardevelopers.local';
    await queryInterface.bulkDelete('users', { email: adminEmail });
    await queryInterface.bulkDelete('roles', { name: ['Admin', 'Staff'] });
  }
};