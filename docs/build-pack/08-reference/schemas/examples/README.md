# Schema examples

These files are automated test fixtures only. They are not app data, they are not sample data, and the shipped app never loads them. Module M01 uses them in its round-trip test: each file must parse against its schema and re-serialise unchanged.

Every value is synthetic. The numbers follow engine vector A (envelope 3,000.00 USD = 300000 minor units; trip 2,230.00 locked and 220.00 optional; repair quote 420.00; offer 640.00 plus 60.00 delivery) so that they tie to the engine tests. No real person, shop or product name appears.
