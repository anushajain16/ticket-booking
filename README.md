# Event Ticket Booking System
(TODO: fill in — overview, setup, screenshots, test report, "My AI Usage")


Name                              Stmts   Miss  Cover   Missing
---------------------------------------------------------------
app\__init__.py                       0      0   100%
app\config.py                         5      0   100%
app\database.py                      13      4    69%   19-23
app\db_types.py                      18      4    78%   20, 22, 27, 30
app\deps.py                          24      1    96%   27
app\main.py                          13      0   100%
app\models.py                        40      0   100%
app\routers\__init__.py               0      0   100%
app\routers\auth.py                  26      0   100%
app\routers\bookings.py              32      0   100%
app\routers\events.py                44      0   100%
app\schemas\__init__.py               0      0   100%
app\schemas\auth.py                  23      1    96%   21
app\schemas\booking.py               10      0   100%
app\schemas\event.py                 25      0   100%
app\schemas\event_search.py          20      0   100%
app\scripts\__init__.py               0      0   100%
app\scripts\create_admin.py          32      1    97%   53
app\scripts\seed_events.py           29      1    97%   62
app\security.py                      14      0   100%
app\services\__init__.py              0      0   100%
app\services\auth_service.py         27      0   100%
app\services\booking_service.py      63      0   100%
app\services\event_service.py        95      3    97%   135-138
---------------------------------------------------------------
TOTAL                               553     15    97%