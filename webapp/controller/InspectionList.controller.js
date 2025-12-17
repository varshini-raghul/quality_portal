sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageToast, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("quality.controller.InspectionList", {

        onInit: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteInspectionList").attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            // Check if user is logged in
            var oSessionModel = this.getOwnerComponent().getModel("session");
            if (!oSessionModel || !oSessionModel.getProperty("/loggedIn")) {
                this.getOwnerComponent().getRouter().navTo("RouteLogin");
                return;
            }

            // Refresh the table data
            this._refreshTable();
        },

        _refreshTable: function () {
            var oTable = this.getView().byId("inspectionTable");
            if (oTable) {
                var oBinding = oTable.getBinding("items");
                if (oBinding) {
                    oBinding.refresh();
                }
            }
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteDashboard");
        },

        onRefresh: function () {
            this._refreshTable();
            MessageToast.show("Data refreshed");
        },

        onSearch: function (oEvent) {
            var sQuery = oEvent.getParameter("query");
            var oTable = this.getView().byId("inspectionTable");
            var oBinding = oTable.getBinding("items");

            var aFilters = [];
            if (sQuery) {
                aFilters = [
                    new Filter({
                        filters: [
                            new Filter("InspectionLot", FilterOperator.Contains, sQuery),
                            new Filter("MaterialNumber", FilterOperator.Contains, sQuery),
                            new Filter("MaterialDesc", FilterOperator.Contains, sQuery)
                        ],
                        and: false
                    })
                ];
            }

            oBinding.filter(aFilters);
        },

        onItemSelect: function (oEvent) {
            var oSelectedItem = oEvent.getParameter("listItem");
            if (oSelectedItem) {
                var oContext = oSelectedItem.getBindingContext();
                var sInspectionLot = oContext.getProperty("InspectionLot");

                // Navigate to Result Recording with the selected lot
                this.getOwnerComponent().getRouter().navTo("RouteResultRecording", {
                    inspectionLot: sInspectionLot
                });
            }
        },

        onItemPress: function (oEvent) {
            var oSource = oEvent.getSource();
            var oContext = oSource.getBindingContext();
            var sInspectionLot = oContext.getProperty("InspectionLot");

            // Navigate to Result Recording with the selected lot
            this.getOwnerComponent().getRouter().navTo("RouteResultRecording", {
                inspectionLot: sInspectionLot
            });
        },

        formatDate: function (oDate) {
            if (!oDate) {
                return "";
            }
            var oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
                style: "medium"
            });
            return oDateFormat.format(oDate);
        }
    });
});
