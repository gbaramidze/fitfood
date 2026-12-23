-- Expenses and salaries are read and written only by the admin panel, through the server and behind its password.
-- These policies let anyone with the public site key read and change them. Run once in the Supabase SQL editor.
DROP POLICY IF EXISTS "Allow public read-write for admin_expenses" ON admin_expenses;
DROP POLICY IF EXISTS "Allow public read-write for admin_salaries" ON admin_salaries;
ALTER TABLE admin_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_salaries ENABLE ROW LEVEL SECURITY;
