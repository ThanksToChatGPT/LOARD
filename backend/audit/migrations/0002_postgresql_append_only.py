from django.db import migrations


def protect(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    schema_editor.execute("""
        CREATE FUNCTION loard_reject_audit_mutation() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            RAISE EXCEPTION 'La bitácora de auditoría es inmutable';
        END;
        $$;
    """)
    schema_editor.execute("""
        CREATE TRIGGER loard_audit_no_rewrite
        BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_auditevent
        FOR EACH STATEMENT EXECUTE FUNCTION loard_reject_audit_mutation();
    """)


def unprotect(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute("DROP TRIGGER IF EXISTS loard_audit_no_rewrite ON audit_auditevent;")
        schema_editor.execute("DROP FUNCTION IF EXISTS loard_reject_audit_mutation();")


class Migration(migrations.Migration):
    dependencies = [("audit", "0001_initial")]
    operations = [migrations.RunPython(protect, unprotect)]
