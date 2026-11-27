-- Four unit conditions: new (boxed), ex_display, graded_b, graded_c (decision #3059).
-- The core schema allowed a single 'graded'; existing rows become 'graded_b'. Drop the constraint
-- first, because the old one rejects the new value. The audit trigger records each converted row
-- as an 'edited' event, so history shows the change.
alter table public.units drop constraint units_condition_valid;

update public.units set condition = 'graded_b' where condition = 'graded';

alter table public.units
  add constraint units_condition_valid check (condition in ('new', 'ex_display', 'graded_b', 'graded_c'));
