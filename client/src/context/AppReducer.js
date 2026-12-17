const AppReducer = (state, action) => {
    switch (action.type) {
        case 'GET_TRANSACTIONS':
            return {
                ...state,
                loading: false,
                error: null,
                transactions: action.payload
            };
        case 'DELETE_TRANSACTION':
            return {
                ...state,
                error: null,
                transactions: state.transactions.filter(transaction => transaction._id !== action.payload)
            };
        case 'ADD_TRANSACTION':
            return {
                ...state,
                error: null,
                transactions: [...state.transactions, action.payload]
            };
        case 'TRANSACTION_ERROR':
            return {
                ...state,
                loading: false,
                error: action.payload
            };
        default:
            return state;
    }
}

export default AppReducer;
