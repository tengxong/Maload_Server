// controllers/booking.controller.js
const { Op, fn, col, literal } = require('sequelize');
const { Booking, Customer, Table, Employee } = require('../models/associations');

const generateBookingNumber = () => {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `BK${timestamp}${random}`.toUpperCase();
};

exports.create = async (req, res) => {
    try {
        const { customerId, tableId, bookingDate, bookingTime, endTime, partySize, specialRequests, depositAmount, employeeId } = req.body;
        
        // Validate required fields
        if (!customerId || !tableId || !bookingDate || !bookingTime || !partySize) {
            return res.status(400).json({ 
                message: 'Missing required fields: customerId, tableId, bookingDate, bookingTime, partySize' 
            });
        }

        // Check if customer exists
        const customer = await Customer.findByPk(customerId);
        if (!customer) {
            return res.status(404).json({ message: 'Customer not found' });
        }

        // Check if table exists
        const table = await Table.findByPk(tableId);
        if (!table) {
            return res.status(404).json({ message: 'Table not found' });
        }

        // Check if employee exists (if provided)
        if (employeeId) {
            const employee = await Employee.findByPk(employeeId);
            if (!employee) {
                return res.status(404).json({ message: 'Employee not found' });
            }
        }

        // Check if table is available at the requested time
        const existingBooking = await Booking.findOne({
            where: {
                tableId,
                bookingDate,
                status: ['CONFIRMED', 'PENDING'],
                [Op.or]: [
                    // New booking starts during existing booking
                    {
                        [Op.and]: [
                            { bookingTime: { [Op.lte]: bookingTime } },
                            { endTime: { [Op.gte]: bookingTime } }
                        ]
                    },
                    // New booking ends during existing booking
                    {
                        [Op.and]: [
                            { bookingTime: { [Op.lte]: endTime || bookingTime } },
                            { endTime: { [Op.gte]: endTime || bookingTime } }
                        ]
                    },
                    // New booking completely contains existing booking
                    {
                        [Op.and]: [
                            { bookingTime: { [Op.gte]: bookingTime } },
                            { endTime: { [Op.lte]: endTime || bookingTime } }
                        ]
                    }
                ]
            }
        });

        if (existingBooking) {
            return res.status(400).json({ 
                message: 'Table is not available at this time. There is a conflicting booking.',
                conflictingBooking: {
                    id: existingBooking.id,
                    bookingNumber: existingBooking.bookingNumber,
                    bookingTime: existingBooking.bookingTime,
                    endTime: existingBooking.endTime
                }
            });
        }
        
        const booking = await Booking.create({
            bookingNumber: generateBookingNumber(),
            customerId,
            tableId,
            bookingDate,
            bookingTime,
            endTime,
            partySize,
            specialRequests,
            depositAmount: depositAmount || 0,
            employeeId
        });

        const bookingWithDetails = await Booking.findByPk(booking.id, {
            include: [
                { 
                    association: 'customer', 
                    attributes: ['id', 'username', 'phone', 'email'] 
                },
                { 
                    association: 'table', 
                    attributes: ['id', 'tableNumber', 'capacity', 'location'] 
                },
                { 
                    association: 'employee', 
                    attributes: ['id', 'username', 'phone'] 
                }
            ]
        });

        return res.status(201).json({
            message: 'Booking created successfully',
            booking: bookingWithDetails
        });
    } catch (error) {
        console.error('Error creating booking:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { status, bookingDate, customerId, tableId, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;
        
        const whereCondition = {};
        if (status) whereCondition.status = status;
        if (bookingDate) whereCondition.bookingDate = bookingDate;
        if (customerId) whereCondition.customerId = customerId;
        if (tableId) whereCondition.tableId = tableId;
        
        const bookings = await Booking.findAndCountAll({
            where: whereCondition,
            include: [
                { 
                    association: 'customer', 
                    attributes: ['id', 'username', 'phone', 'email'] 
                },
                { 
                    association: 'table', 
                    attributes: ['id', 'tableNumber', 'capacity', 'location'] 
                },
                { 
                    association: 'employee', 
                    attributes: ['id', 'username'] 
                }
            ],
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [['bookingDate', 'DESC'], ['bookingTime', 'DESC']]
        });

        return res.status(200).json({
            bookings: bookings.rows,
            totalCount: bookings.count,
            currentPage: parseInt(page),
            totalPages: Math.ceil(bookings.count / limit),
            hasNextPage: Math.ceil(bookings.count / limit) > parseInt(page),
            hasPreviousPage: parseInt(page) > 1
        });
    } catch (error) {
        console.error('Error fetching bookings:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        if (!id || isNaN(id)) {
            return res.status(400).json({ message: 'Invalid booking ID' });
        }
        
        const booking = await Booking.findByPk(id, {
            include: [
                { 
                    association: 'customer',
                    attributes: { exclude: ['password'] }
                },
                { 
                    association: 'table' 
                },
                { 
                    association: 'employee', 
                    attributes: { exclude: ['password'] } 
                },
                { 
                    association: 'order' 
                }
            ]
        });
        
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        return res.status(200).json({
            message: 'Booking retrieved successfully',
            booking
        });
    } catch (error) {
        console.error('Error fetching booking:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { tableId, bookingDate, bookingTime, endTime, partySize, specialRequests, depositAmount } = req.body;
        
        if (!id || isNaN(id)) {
            return res.status(400).json({ message: 'Invalid booking ID' });
        }
        
        const booking = await Booking.findByPk(id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        // Check if trying to update a completed or cancelled booking
        if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
            return res.status(400).json({ 
                message: 'Cannot update a completed or cancelled booking' 
            });
        }

        // If updating table or time, check for conflicts
        if (tableId && tableId !== booking.tableId || 
            bookingDate && bookingDate !== booking.bookingDate ||
            bookingTime && bookingTime !== booking.bookingTime ||
            endTime && endTime !== booking.endTime) {
            
            const conflictBooking = await Booking.findOne({
                where: {
                    id: { [Op.ne]: id }, // Exclude current booking
                    tableId: tableId || booking.tableId,
                    bookingDate: bookingDate || booking.bookingDate,
                    status: ['CONFIRMED', 'PENDING'],
                    [Op.or]: [
                        {
                            [Op.and]: [
                                { bookingTime: { [Op.lte]: bookingTime || booking.bookingTime } },
                                { endTime: { [Op.gte]: bookingTime || booking.bookingTime } }
                            ]
                        },
                        {
                            [Op.and]: [
                                { bookingTime: { [Op.lte]: endTime || booking.endTime || bookingTime || booking.bookingTime } },
                                { endTime: { [Op.gte]: endTime || booking.endTime || bookingTime || booking.bookingTime } }
                            ]
                        }
                    ]
                }
            });

            if (conflictBooking) {
                return res.status(400).json({ 
                    message: 'Time slot conflict with another booking',
                    conflictingBooking: {
                        id: conflictBooking.id,
                        bookingNumber: conflictBooking.bookingNumber
                    }
                });
            }
        }

        const updateData = {};
        if (tableId) updateData.tableId = tableId;
        if (bookingDate) updateData.bookingDate = bookingDate;
        if (bookingTime) updateData.bookingTime = bookingTime;
        if (endTime) updateData.endTime = endTime;
        if (partySize) updateData.partySize = partySize;
        if (specialRequests !== undefined) updateData.specialRequests = specialRequests;
        if (depositAmount !== undefined) updateData.depositAmount = depositAmount;

        await booking.update(updateData);

        const updatedBooking = await Booking.findByPk(id, {
            include: [
                { association: 'customer', attributes: ['id', 'username', 'phone'] },
                { association: 'table', attributes: ['id', 'tableNumber', 'capacity'] },
                { association: 'employee', attributes: ['id', 'username'] }
            ]
        });

        return res.status(200).json({
            message: 'Booking updated successfully',
            booking: updatedBooking
        });
    } catch (error) {
        console.error('Error updating booking:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        if (!id || isNaN(id)) {
            return res.status(400).json({ message: 'Invalid booking ID' });
        }

        if (!status) {
            return res.status(400).json({ message: 'Status is required' });
        }

        const validStatuses = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ 
                message: 'Invalid status. Valid statuses are: ' + validStatuses.join(', ') 
            });
        }
        
        const booking = await Booking.findByPk(id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        // Prevent changing status from completed/cancelled to other statuses
        if ((booking.status === 'COMPLETED' || booking.status === 'CANCELLED') && 
            status !== booking.status) {
            return res.status(400).json({ 
                message: 'Cannot change status of a completed or cancelled booking' 
            });
        }

        await booking.update({ status });
        
        // Update table status based on booking status
        const table = await Table.findByPk(booking.tableId);
        if (table) {
            if (status === 'CONFIRMED') {
                await table.update({ status: 'RESERVED' });
            } else if (status === 'COMPLETED' || status === 'CANCELLED' || status === 'NO_SHOW') {
                await table.update({ status: 'AVAILABLE' });
            }
        }

        return res.status(200).json({ 
            message: 'Booking status updated successfully',
            booking: {
                id: booking.id,
                bookingNumber: booking.bookingNumber,
                status: status,
                tableStatus: table ? table.status : null
            }
        });
    } catch (error) {
        console.error('Error updating booking status:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        if (!id || isNaN(id)) {
            return res.status(400).json({ message: 'Invalid booking ID' });
        }
        
        const booking = await Booking.findByPk(id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        // Check if booking has associated orders
        const hasOrders = await booking.getOrder();
        if (hasOrders) {
            return res.status(400).json({ 
                message: 'Cannot delete booking with associated orders. Cancel the booking instead.' 
            });
        }

        // Store table ID before deletion
        const tableId = booking.tableId;
        
        await booking.destroy();

        // Make sure table is available after booking deletion
        await Table.update(
            { status: 'AVAILABLE' },
            { where: { id: tableId } }
        );

        return res.status(200).json({ 
            message: 'Booking deleted successfully',
            deletedBookingId: id
        });
    } catch (error) {
        console.error('Error deleting booking:', error);
        return res.status(500).json({ message: error.message });
    }
};

// Additional helper methods
exports.getBookingsByDate = async (req, res) => {
    try {
        const { date } = req.params;
        
        if (!date) {
            return res.status(400).json({ message: 'Date is required' });
        }

        const bookings = await Booking.findAll({
            where: {
                bookingDate: date,
                status: { [Op.ne]: 'CANCELLED' }
            },
            include: [
                { association: 'customer', attributes: ['id', 'username', 'phone'] },
                { association: 'table', attributes: ['id', 'tableNumber', 'capacity'] },
                { association: 'employee', attributes: ['id', 'username'] }
            ],
            order: [['bookingTime', 'ASC']]
        });

        return res.status(200).json({
            message: 'Bookings retrieved successfully',
            date: date,
            totalBookings: bookings.length,
            bookings
        });
    } catch (error) {
        console.error('Error fetching bookings by date:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getAvailableTables = async (req, res) => {
    try {
        const { date, startTime, endTime } = req.query;
        
        if (!date || !startTime) {
            return res.status(400).json({ 
                message: 'Date and startTime are required' 
            });
        }

        // Get all tables
        const allTables = await Table.findAll({
            where: { status: { [Op.ne]: 'MAINTENANCE' } }
        });

        // Get booked tables for the date and time
        const bookedTables = await Booking.findAll({
            where: {
                bookingDate: date,
                status: ['CONFIRMED', 'PENDING'],
                [Op.or]: [
                    {
                        [Op.and]: [
                            { bookingTime: { [Op.lte]: startTime } },
                            { endTime: { [Op.gte]: startTime } }
                        ]
                    },
                    {
                        [Op.and]: [
                            { bookingTime: { [Op.lte]: endTime || startTime } },
                            { endTime: { [Op.gte]: endTime || startTime } }
                        ]
                    }
                ]
            },
            attributes: ['tableId']
        });

        const bookedTableIds = bookedTables.map(booking => booking.tableId);
        const availableTables = allTables.filter(table => !bookedTableIds.includes(table.id));

        return res.status(200).json({
            message: 'Available tables retrieved successfully',
            searchCriteria: { date, startTime, endTime },
            totalAvailable: availableTables.length,
            availableTables
        });
    } catch (error) {
        console.error('Error fetching available tables:', error);
        return res.status(500).json({ message: error.message });
    }
};

// Get today's booking count
exports.getTodayBookingCount = async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0]; // Get today's date in YYYY-MM-DD format
        
        const todayBookingCount = await Booking.count({
            where: {
                bookingDate: today,
                status: { [Op.ne]: 'CANCELLED' } // Exclude cancelled bookings
            }
        });

        return res.status(200).json({
            message: 'Today booking count retrieved successfully',
            date: today,
            todayBookingCount
        });
    } catch (error) {
        console.error('Error fetching today booking count:', error);
        return res.status(500).json({ message: error.message });
    }
};

// Get monthly booking statistics
exports.getMonthlyBookings = async (req, res) => {
    try {
        const currentYear = new Date().getFullYear();
        
        // Lao month names
        const laoMonths = [
            'ມັງກອນ',   // January
            'ກຸມພາ',     // February  
            'ມີນາ',      // March
            'ເມສາ',     // April
            'ພຶດສະພາ',  // May
            'ມິຖຸນາ',    // June
            'ກໍລະກົດ',   // July
            'ສິງຫາ',     // August
            'ກັນຍາ',     // September
            'ຕຸລາ',      // October
            'ພະຈິກ',    // November
            'ທັນວາ'      // December
        ];

        // Get all bookings for current year
        const bookings = await Booking.findAll({
            attributes: ['bookingDate'],
            where: {
                bookingDate: {
                    [Op.gte]: `${currentYear}-01-01`,
                    [Op.lte]: `${currentYear}-12-31`
                },
                status: { [Op.ne]: 'CANCELLED' }
            },
            raw: true
        });

        // Process bookings to count by month
        const monthCounts = {};
        bookings.forEach(booking => {
            const date = new Date(booking.bookingDate);
            const month = date.getMonth() + 1; // getMonth() returns 0-11, so add 1
            monthCounts[month] = (monthCounts[month] || 0) + 1;
        });

        // Create array with all 12 months, filling in data or 0 for months with no bookings
        const monthlyBookings = [];
        for (let i = 1; i <= 12; i++) {
            monthlyBookings.push({
                month: laoMonths[i - 1],
                value: monthCounts[i] || 0
            });
        }

        return res.status(200).json({
            message: 'Monthly bookings retrieved successfully',
            year: currentYear,
            monthlyBookings
        });
    } catch (error) {
        console.error('Error fetching monthly bookings:', error);
        return res.status(500).json({ message: error.message });
    }
};

// Get recent bookings (last 10)
exports.getRecentBookings = async (req, res) => {
    try {
        const recentBookings = await Booking.findAll({
            include: [
                { 
                    association: 'customer', 
                    attributes: ['username', 'phone'] 
                }
            ],
            where: {
                status: { [Op.ne]: 'CANCELLED' }
            },
            order: [
                ['createdAt', 'DESC']
            ],
            limit: 10
        });

        // Format the data according to your requirements
        const formattedBookings = recentBookings.map((booking, index) => {
            // Status mapping to Lao
            const statusMap = {
                'PENDING': 'ລໍຖ້າ',
                'CONFIRMED': 'ຢືນຍັນ',
                'COMPLETED': 'ສຳເລັດ',
                'CANCELLED': 'ຍົກເລີກ',
                'NO_SHOW': 'ບໍ່ມາ'
            };

            return {
                idx: index + 1,
                username: booking.customer ? booking.customer.username : 'N/A',
                phone: booking.customer ? booking.customer.phone : 'N/A',
                date: booking.bookingDate,
                status: statusMap[booking.status] || booking.status
            };
        });

        return res.status(200).json({
            message: 'Recent bookings retrieved successfully',
            totalCount: formattedBookings.length,
            recentBookings: formattedBookings
        });
    } catch (error) {
        console.error('Error fetching recent bookings:', error);
        return res.status(500).json({ message: error.message });
    }
};

// Combined dashboard statistics API
exports.getDashboardStats = async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        const currentYear = new Date().getFullYear();
        
        // Lao month names
        const laoMonths = [
            'ມັງກອນ', 'ກຸມພາ', 'ມີນາ', 'ເມສາ', 'ພຶດສະພາ', 'ມິຖຸນາ',
            'ກໍລະກົດ', 'ສິງຫາ', 'ກັນຍາ', 'ຕຸລາ', 'ພະຈິກ', 'ທັນວາ'
        ];

        // Get today's booking count
        const todayBookingCount = await Booking.count({
            where: {
                bookingDate: today,
                status: { [Op.ne]: 'CANCELLED' }
            }
        });

        // Get all bookings for current year
        const yearBookings = await Booking.findAll({
            attributes: ['bookingDate'],
            where: {
                bookingDate: {
                    [Op.gte]: `${currentYear}-01-01`,
                    [Op.lte]: `${currentYear}-12-31`
                },
                status: { [Op.ne]: 'CANCELLED' }
            },
            raw: true
        });

        // Process bookings to count by month
        const monthCounts = {};
        yearBookings.forEach(booking => {
            const date = new Date(booking.bookingDate);
            const month = date.getMonth() + 1;
            monthCounts[month] = (monthCounts[month] || 0) + 1;
        });

        const monthlyBookings = [];
        for (let i = 1; i <= 12; i++) {
            monthlyBookings.push({
                month: laoMonths[i - 1],
                value: monthCounts[i] || 0
            });
        }

        // Get recent bookings
        const recentBookingsData = await Booking.findAll({
            include: [
                { 
                    association: 'customer', 
                    attributes: ['username', 'phone'] 
                }
            ],
            where: {
                status: { [Op.ne]: 'CANCELLED' }
            },
            order: [['createdAt', 'DESC']],
            limit: 10
        });

        const statusMap = {
            'PENDING': 'ລໍຖ້າ',
            'CONFIRMED': 'ຢືນຍັນ',
            'COMPLETED': 'ສຳເລັດ',
            'NO_SHOW': 'ບໍ່ມາ'
        };

        const recentBookings = recentBookingsData.map((booking, index) => ({
            idx: index + 1,
            username: booking.customer ? booking.customer.username : 'N/A',
            phone: booking.customer ? booking.customer.phone : 'N/A',
            date: booking.bookingDate,
            status: statusMap[booking.status] || booking.status
        }));

        return res.status(200).json({
            message: 'Dashboard statistics retrieved successfully',
            todayBookingCount,
            monthlyBookings,
            recentBookings
        });
    } catch (error) {
        console.error('Error fetching dashboard statistics:', error);
        return res.status(500).json({ message: error.message });
    }
};